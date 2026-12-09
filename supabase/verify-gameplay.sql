-- Rollback-only Wizurd gateway and gameplay verification.
-- Transaction rolls back every test account, login, battle, and item write.
begin;
do $$
declare
  a uuid; b uuid; pw text:=encode(extensions.gen_random_bytes(18),'hex');
  x jsonb; y jsonb; z jsonb; token_a text; token_b text; chest_a uuid;
  before_count integer; before_pending integer; before_inventory integer; i integer;
  replay_a jsonb; replay_b jsonb; snap_a jsonb; snap_b jsonb;
begin
  assert not has_schema_privilege('wizurd_game_owner','public','CREATE'),'gateway owner can create public objects';
  assert not has_schema_privilege('wizurd_game_owner','wizurd_private','CREATE'),'gateway owner can create private objects';
  assert not has_schema_privilege('anon','wizurd_private','USAGE'),'anon unexpectedly has private schema access';
  assert not has_schema_privilege('wizurd_game_owner','mortplash_private','USAGE'),'game role has Mortplash schema access';
  assert not has_table_privilege('wizurd_game_owner','wizurd_private.server_settings','SELECT'),'game role has settings access';
  assert not has_table_privilege('anon','wizurd_private.game_accounts','SELECT'),'anon has account-table access';
  assert not has_function_privilege('anon','wizurd_private.game_state(uuid)','EXECUTE'),'private helper is callable by anon';
  assert has_function_privilege('anon','public.wizurd_gateway(text,jsonb,text)','EXECUTE'),'public gateway missing anon permission';

  insert into wizurd_private.game_accounts(login,password_hash,name)
  values('qa_wizurd_alpha',extensions.crypt(pw,extensions.gen_salt('bf',10)),'QA Alpha') returning id into a;
  insert into wizurd_private.game_accounts(login,password_hash,name)
  values('qa_wizurd_beta',extensions.crypt(pw,extensions.gen_salt('bf',10)),'QA Beta') returning id into b;
  x:=public.wizurd_gateway('login',jsonb_build_object('login','qa_wizurd_alpha','password',pw,'name','QA Renamed'));
  assert (x->>'ok')::boolean,x::text;
  token_a:=x#>>'{session,token}';
  assert length(token_a)=64,'session entropy/format wrong';
  assert x#>>'{data,player,name}'='QA Renamed','login rename failed';
  assert (x#>>'{data,pendingChestCount}')::integer>=1,'welcome chest missing';
  select count(*) into before_count from wizurd_private.game_battles where account_id=a and slot<=3 and day=(now() at time zone 'UTC')::date;
  assert before_count=3,'expected exactly three daily battles';
  perform wizurd_private.game_tick();
  assert (select count(*) from wizurd_private.game_battles where account_id=a and slot<=3 and day=(now() at time zone 'UTC')::date)=3,'daily replay duplicated';

  y:=public.wizurd_gateway('login',jsonb_build_object('login','qa_wizurd_alpha','password',pw,'name',''));
  assert y#>>'{data,player,name}'='QA Renamed','blank login name reset display name';
  y:=public.wizurd_gateway('login',jsonb_build_object('login','qa_wizurd_alpha','password',pw));
  assert y#>>'{data,player,name}'='QA Renamed','missing login name reset display name';
  y:=public.wizurd_gateway('rename',jsonb_build_object('name',E'bad\nname'),token_a);
  assert y#>>'{error,code}'='INVALID_NAME','control character accepted';
  y:=public.wizurd_gateway('state','{}',repeat('0',64));
  assert y#>>'{error,code}'='UNAUTHORIZED','invalid session accepted';

  -- Execute through the actual anon role. Only the gateway may elevate.
  execute 'set local role anon';
  y:=public.wizurd_gateway('state','{}',token_a);
  execute 'set local role postgres';
  assert y#>>'{data,player,id}'=a::text,'anon gateway returned another account';
  before_pending:=(y#>>'{data,pendingChestCount}')::integer;
  before_inventory:=(y#>>'{data,inventoryTotal}')::integer;
  chest_a:=(y#>>'{data,chests,0,id}')::uuid;
  x:=public.wizurd_gateway('open_chest',jsonb_build_object('id',chest_a),token_a);
  assert (x->>'ok')::boolean,x::text;
  assert (x#>>'{data,pendingChestCount}')::integer=before_pending-1,'chest not consumed exactly once';
  assert (x#>>'{data,inventoryTotal}')::integer=before_inventory+1,'item not persisted';
  assert (x#>>'{opened,0,equipped}')::boolean,'first item failed auto-equip';
  y:=public.wizurd_gateway('open_chest',jsonb_build_object('id',chest_a),token_a);
  assert (y#>>'{opened,0,alreadyOpened}')::boolean,'duplicate claim not identified';
  assert y#>'{data,equipment}'=x#>'{data,equipment}','duplicate claim changed equipment';
  assert (y#>>'{data,inventoryTotal}')::integer=before_inventory+1,'duplicate claim created another item';
  y:=public.wizurd_gateway('login',jsonb_build_object('login','qa_wizurd_beta','password',pw));
  token_b:=y#>>'{session,token}';
  y:=public.wizurd_gateway('open_chest',jsonb_build_object('id',chest_a),token_b);
  assert y#>>'{error,code}'='CHEST_NOT_FOUND','cross-account chest access accepted';

  x:=public.wizurd_gateway('state','{}',token_a);
  y:=public.wizurd_gateway('practice',jsonb_build_object('opponentId',b),token_a);
  assert y#>>'{battle,source}'='practice','practice replay missing';
  assert y#>'{data,player}'=x#>'{data,player}','practice changed player progress';
  assert y#>'{data,chests}'=x#>'{data,chests}','practice awarded a chest';
  assert y#>'{data,battles}'=x#>'{data,battles}','practice created ranked history';
  x:=public.wizurd_gateway('hunt','{}',token_a);
  y:=public.wizurd_gateway('hunt','{}',token_a);
  assert x#>>'{battle,id}'=y#>>'{battle,id}','hunt retry rerolled result';
  assert (select count(*) from wizurd_private.game_battles where account_id=a and slot=4 and day=(now() at time zone 'UTC')::date)=1,'hunt duplicated';
  assert x#>'{data,chests}'=y#>'{data,chests}','hunt retry awarded another chest';

  snap_a:=wizurd_private.game_snapshot(a);snap_b:=wizurd_private.game_snapshot(b);
  replay_a:=wizurd_private.game_simulate(snap_a,snap_b,'practice',false,42);
  replay_b:=wizurd_private.game_simulate(snap_a,snap_b,'practice',false,42);
  assert replay_a->'events'=replay_b->'events','saved seed is not deterministic';
  assert (select bool_and((v->>'remainingHealth')::integer>=0) from jsonb_array_elements(replay_a->'events') v),'negative battle HP';

  for i in 1..5 loop
    y:=public.wizurd_gateway('login',jsonb_build_object('login','qa_wizurd_beta','password','wrong'));
    assert y#>>'{error,code}'='LOGIN_FAILED','bad password accepted';
  end loop;
  assert (select login_failures from wizurd_private.game_accounts where id=b)=5,'failed-login counters rolled back';
  assert (select locked_until>now() from wizurd_private.game_accounts where id=b),'login lock missing';
  y:=public.wizurd_gateway('login',jsonb_build_object('login','qa_wizurd_beta','password',pw));
  assert y#>>'{error,code}'='LOGIN_FAILED','locked account login accepted';
  y:=public.wizurd_gateway('logout','{}',token_a);
  y:=public.wizurd_gateway('state','{}',token_a);
  assert y#>>'{error,code}'='UNAUTHORIZED','logout did not invalidate session';
  -- Equal-stat initiative should not systematically favor the requester.
  select count(*) into before_count from generate_series(1,200) seed
    where wizurd_private.game_simulate(snap_a,snap_a,'practice',false,seed)->>'outcome'='victory';
  assert before_count between 60 and 140,'equal-stat battles are heavily biased';
  -- Catch up missed level dates only once, even with repeated daily ticks.
  select level into before_count from wizurd_private.game_accounts where id=a;
  update wizurd_private.game_accounts set last_upgrade=(now() at time zone 'UTC')::date-2 where id=a;
  perform wizurd_private.game_tick();
  perform wizurd_private.game_tick();
  assert (select level from wizurd_private.game_accounts where id=a)=before_count+2,'daily level catchup is not idempotent';
  raise notice 'Wizurd auth, ownership, daily idempotency, chest, practice, hunt, and replay checks passed';
end $$;
rollback;
