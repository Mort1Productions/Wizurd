-- Historical export of the applied Wizurd prototype migration.
-- Prototype-only username/password auth. All data is Wizurd-owned.
-- The public SECURITY DEFINER gateway is a deliberate custom-auth exception:
-- its NOLOGIN owner can access only the new game tables, never Mortplash/settings.

do $$ begin
  if not exists (select 1 from pg_roles where rolname='wizurd_game_owner') then
    create role wizurd_game_owner nologin noinherit nobypassrls;
  end if;
end $$;
grant wizurd_game_owner to postgres;
grant usage on schema wizurd_private, extensions to wizurd_game_owner;
-- Required while assigning ownership; the role cannot log in, and these
-- CREATE privileges are revoked before the migration transaction commits.
grant create on schema wizurd_private, public to wizurd_game_owner;

create table wizurd_private.game_accounts (
  id uuid primary key default gen_random_uuid(),
  login text not null unique check (login=lower(login) and login ~ '^[a-z0-9_]{3,24}$'),
  password_hash text not null check (password_hash like '$2%'),
  name text not null check (char_length(name) between 2 and 18 and name !~ '[[:cntrl:]]'),
  level integer not null default 1 check (level between 1 and 100000),
  style text not null default 'balanced' check (style in ('balanced','aggressive','defensive')),
  equipment jsonb not null default '{}'::jsonb check (jsonb_typeof(equipment)='object'),
  wins integer not null default 0 check (wins>=0),
  losses integer not null default 0 check (losses>=0),
  rating integer not null default 1000,
  last_upgrade date not null default (now() at time zone 'UTC')::date,
  login_failures integer not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz,
  last_practice_at timestamptz
);

create table wizurd_private.game_sessions (
  token_hash bytea primary key,
  account_id uuid not null references wizurd_private.game_accounts(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now()+interval '7 days')
);
create index game_sessions_account_idx on wizurd_private.game_sessions(account_id);
create index game_sessions_expiry_idx on wizurd_private.game_sessions(expires_at);

create table wizurd_private.game_days (
  day date primary key,
  snapshots jsonb not null check (jsonb_typeof(snapshots)='array'),
  created_at timestamptz not null default now()
);

create table wizurd_private.game_battles (
  id uuid primary key,
  account_id uuid not null references wizurd_private.game_accounts(id) on delete cascade,
  day date not null,
  slot smallint not null check (slot between 1 and 4),
  replay jsonb not null,
  created_at timestamptz not null default now(),
  unique(account_id,day,slot)
);
create index game_battles_account_recent_idx on wizurd_private.game_battles(account_id,created_at desc);

create table wizurd_private.game_chests (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references wizurd_private.game_accounts(id) on delete cascade,
  battle_id uuid unique references wizurd_private.game_battles(id) on delete cascade,
  source text not null check (source in ('welcome','battle')),
  level integer not null check (level>=1),
  tier text not null default 'common',
  created_at timestamptz not null default now(),
  opened_at timestamptz,
  item jsonb,
  check ((opened_at is null)=(item is null))
);
create unique index game_one_welcome_chest_idx on wizurd_private.game_chests(account_id) where source='welcome';
create index game_pending_chests_idx on wizurd_private.game_chests(account_id,created_at) where opened_at is null;

-- At most 64 bounded unknown-user buckets, avoiding attacker-controlled table growth.
create table wizurd_private.game_login_buckets (
  bucket integer primary key check(bucket between 0 and 63),
  attempts integer not null default 0,
  window_start timestamptz not null default now()
);

do $$ declare t text; begin
  foreach t in array array['game_accounts','game_sessions','game_days','game_battles','game_chests','game_login_buckets'] loop
    execute format('alter table wizurd_private.%I owner to wizurd_game_owner',t);
    execute format('alter table wizurd_private.%I enable row level security',t);
    execute format('alter table wizurd_private.%I force row level security',t);
    execute format('revoke all on wizurd_private.%I from public,anon,authenticated,service_role',t);
    execute format('create policy game_owner_only on wizurd_private.%I to wizurd_game_owner using (true) with check (true)',t);
  end loop;
end $$;

create function wizurd_private.game_stats(p_level integer,p_equipment jsonb,p_style text)
returns jsonb language plpgsql immutable set search_path='' as $$
declare
  robe integer:=coalesce((p_equipment#>>'{robe,power}')::integer,0);
  amulet integer:=coalesce((p_equipment#>>'{amulet,power}')::integer,0);
  staff integer:=coalesce((p_equipment#>>'{staff,power}')::integer,0);
  hat integer:=coalesce((p_equipment#>>'{hat,power}')::integer,0);
  boots integer:=coalesce((p_equipment#>>'{boots,power}')::integer,0);
  hp integer:=30+4*p_level+3*robe+amulet;
  magic integer:=7+p_level+2*staff+amulet/2;
  armor integer:=2+p_level/3+hat+robe;
begin
  if p_style='aggressive' then magic:=round(magic*1.15); armor:=greatest(0,armor-1);
  elsif p_style='defensive' then hp:=round(hp*1.10); magic:=round(magic*.95); armor:=armor+2;
  end if;
  return jsonb_build_object('health',hp,'magic',magic,'armor',armor,'speed',5+p_level/5+boots);
end $$;

create function wizurd_private.game_snapshot(p_id uuid)
returns jsonb language sql volatile set search_path='' as $$
  select jsonb_build_object('id',id,'name',name,'kind','wizard','level',level,'style',style,
    'equipment',equipment,'stats',wizurd_private.game_stats(level,equipment,style))
  from wizurd_private.game_accounts where id=p_id;
$$;

create function wizurd_private.game_monster(p_level integer,p_kind text default 'goblin')
returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('name',case p_kind when 'slime' then 'Moss slime' when 'bat' then 'Cave bat' else 'Goblin scout' end,
    'kind',p_kind,'level',p_level,'style','balanced','equipment','{}'::jsonb,
    'stats',jsonb_build_object('health',24+3*p_level,'magic',5+p_level,'armor',1+p_level/4,'speed',4+p_level/6));
$$;

-- Deterministic simulation randomness; cryptographic session tokens are separate.
create function wizurd_private.game_random(p_seed integer,p_step integer)
returns numeric language sql immutable set search_path='' as $$
  select (('x'||substr(md5(p_seed::text||':'||p_step::text),1,8))::bit(32)::bigint)/4294967296.0;
$$;

create function wizurd_private.game_simulate(p_hero jsonb,p_enemy jsonb,p_source text,p_pet boolean default false,p_seed integer default null)
returns jsonb language plpgsql volatile set search_path='' as $$
declare
  actor jsonb; actors jsonb; hero_hp integer:=(p_hero#>>'{stats,health}')::integer;
  enemy_hp integer:=(p_enemy#>>'{stats,health}')::integer;
  events jsonb:='[]'; round_no integer:=0; i integer:=0; d integer; hp integer;
  attacker text; target text; order_ids text[]; atk integer; def integer; critical boolean;
  battle_id uuid:=gen_random_uuid(); seed integer:=coalesce(p_seed,((('x'||encode(extensions.gen_random_bytes(4),'hex'))::bit(32)::bigint)%2147483647)::integer);
begin
  actors:=jsonb_build_object('wizard',jsonb_build_object('id','wizard','kind','wizard','name',p_hero->>'name','health',hero_hp,'stats',p_hero->'stats','equipment',p_hero->'equipment'),
    'enemy',jsonb_build_object('id','enemy','kind',p_enemy->>'kind','name',p_enemy->>'name','health',enemy_hp,'stats',p_enemy->'stats','equipment',p_enemy->'equipment'));
  if p_pet then actors:=actors||jsonb_build_object('chicken',jsonb_build_object('id','chicken','kind','chicken','name','Chicken','health',10)); end if;
  if (p_enemy#>>'{stats,speed}')::integer>(p_hero#>>'{stats,speed}')::integer then
    order_ids:=case when p_pet then array['enemy','wizard','chicken'] else array['enemy','wizard'] end;
  else order_ids:=case when p_pet then array['wizard','chicken','enemy'] else array['wizard','enemy'] end; end if;
  while hero_hp>0 and enemy_hp>0 and round_no<40 loop
    round_no:=round_no+1;
    foreach attacker in array order_ids loop
      exit when hero_hp<=0 or enemy_hp<=0;
      if attacker='enemy' then target:='wizard'; atk:=(p_enemy#>>'{stats,magic}')::integer; def:=(p_hero#>>'{stats,armor}')::integer;
      elsif attacker='chicken' then target:='enemy'; atk:=3; def:=0;
      else target:='enemy'; atk:=(p_hero#>>'{stats,magic}')::integer; def:=(p_enemy#>>'{stats,armor}')::integer; end if;
      critical:=wizurd_private.game_random(seed,i*2)<.10;
      d:=greatest(2,atk-floor(def*.45)::integer+floor(wizurd_private.game_random(seed,i*2+1)*5)::integer-2);
      if critical and attacker<>'chicken' then d:=round(d*1.5); end if;
      if target='wizard' then hero_hp:=greatest(0,hero_hp-d); hp:=hero_hp; else enemy_hp:=greatest(0,enemy_hp-d); hp:=enemy_hp; end if;
      events:=events||jsonb_build_array(jsonb_build_object('actorId',attacker,'targetId',target,'damage',d,
        'remainingHealth',hp,'at',380+i*780,'impactAt',710+i*780,'round',round_no,'variant',round_no%2=0,'critical',critical));
      i:=i+1;
    end loop;
  end loop;
  return jsonb_build_object('id',battle_id,'seed',seed,'rulesVersion',1,'rng','md5-v1','opponent',p_enemy->>'kind',
    'opponentName',p_enemy->>'name','source',p_source,'actors',actors,'events',events,
    'duration',710+greatest(0,i-1)*780+1000,
    'outcome',case when enemy_hp=0 then 'victory' when hero_hp=0 then 'defeat' else 'draw' end,
    'createdAt',now(),'snapshot',jsonb_build_object('hero',p_hero,'enemy',p_enemy));
end $$;

create function wizurd_private.game_tick()
returns void language plpgsql security definer set search_path='' as $$
declare
  today date:=(now() at time zone 'UTC')::date;
  p record; slot_no integer; snaps jsonb; hero jsonb; enemy jsonb; replay jsonb; cid uuid;
begin
  -- Acquire before account row locks in every path. Serializes daily creation/retries.
  perform pg_advisory_xact_lock(hashtextextended('wizurd-prototype-daily',0));
  update wizurd_private.game_accounts set level=least(100000,level+(today-last_upgrade)),last_upgrade=today where last_upgrade<today;
  insert into wizurd_private.game_days(day,snapshots)
  select today,coalesce(jsonb_agg(wizurd_private.game_snapshot(id) order by id),'[]') from wizurd_private.game_accounts
  on conflict(day) do nothing;
  select snapshots into snaps from wizurd_private.game_days where day=today;

  -- Handle accounts provisioned later on the same day without changing old snapshots.
  for p in select id from wizurd_private.game_accounts a where not exists(select 1 from jsonb_array_elements(snaps) s where s->>'id'=a.id::text) order by id loop
    snaps:=snaps||jsonb_build_array(wizurd_private.game_snapshot(p.id));
  end loop;
  update wizurd_private.game_days set snapshots=snaps where day=today and snapshots is distinct from snaps;

  for p in select id,level from wizurd_private.game_accounts order by id loop
    insert into wizurd_private.game_chests(account_id,source,level,tier)
    values(p.id,'welcome',p.level,'rare') on conflict(account_id) where source='welcome' do nothing;
    select value into hero from jsonb_array_elements(snaps) where value->>'id'=p.id::text;
    for slot_no in 1..3 loop
      if exists(select 1 from wizurd_private.game_battles where account_id=p.id and day=today and slot=slot_no) then continue; end if;
      select value into enemy from jsonb_array_elements(snaps)
      where value->>'id'<>p.id::text and abs((value->>'level')::integer-(hero->>'level')::integer)<=3
      order by md5(today::text||p.id::text||(value->>'id')) offset (slot_no-1) limit 1;
      if enemy is null then enemy:=wizurd_private.game_monster(p.level,(array['goblin','slime','goblin'])[slot_no]); end if;
      replay:=wizurd_private.game_simulate(hero,enemy,case when enemy?'id' then 'player' else 'monster' end,not(enemy?'id'));
      replay:=replay||jsonb_build_object('day',today,'slot',slot_no);
      insert into wizurd_private.game_battles(id,account_id,day,slot,replay)
      values((replay->>'id')::uuid,p.id,today,slot_no,replay);
      if replay->>'outcome'='victory' then
        insert into wizurd_private.game_chests(account_id,battle_id,source,level,tier)
        values(p.id,(replay->>'id')::uuid,'battle',p.level,'common') returning id into cid;
        update wizurd_private.game_accounts set wins=wins+1,rating=rating+12 where id=p.id;
      elsif replay->>'outcome'='defeat' then
        update wizurd_private.game_accounts set losses=losses+1,rating=greatest(0,rating-8) where id=p.id;
      end if;
    end loop;
  end loop;
  -- Bounded cleanup, so a daily call never scans/deletes an unbounded session set.
  delete from wizurd_private.game_sessions where token_hash in (
    select token_hash from wizurd_private.game_sessions where expires_at<now() order by expires_at limit 200
  );
end $$;

create function wizurd_private.game_state(p_id uuid)
returns jsonb language sql volatile set search_path='' as $$
select jsonb_build_object(
  'player',jsonb_build_object('id',p.id,'login',p.login,'name',p.name,'level',p.level,'wins',p.wins,'losses',p.losses,'style',p.style,'rating',p.rating),
  'stats',wizurd_private.game_stats(p.level,p.equipment,p.style),
  'equipment',p.equipment,
  'inventoryTotal',(select count(*) from wizurd_private.game_chests where account_id=p.id and opened_at is not null),
  'pendingChestCount',(select count(*) from wizurd_private.game_chests where account_id=p.id and opened_at is null),
  'inventory',coalesce((select jsonb_agg(item order by opened_at desc) from (select item,opened_at from wizurd_private.game_chests where account_id=p.id and opened_at is not null order by opened_at desc limit 100) x),'[]'),
  'chests',coalesce((select jsonb_agg(jsonb_build_object('id',id,'tier',tier,'level',level,'createdAt',created_at) order by created_at) from (select * from wizurd_private.game_chests where account_id=p.id and opened_at is null order by created_at limit 100) x),'[]'),
  'battles',coalesce((select jsonb_agg(replay||jsonb_build_object('chestId',c_id) order by created_at desc) from
    (select b.replay,b.created_at,c.id c_id from wizurd_private.game_battles b left join wizurd_private.game_chests c on c.battle_id=b.id where b.account_id=p.id order by b.created_at desc,b.slot desc limit 30) x),'[]'),
  'ladder',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'level',level,'wins',wins,'losses',losses,'rating',rating,'rank',rank) order by rank) from
    (select id,name,level,wins,losses,rating,row_number() over(order by rating desc,wins desc,level desc,id) rank from wizurd_private.game_accounts order by rating desc,wins desc,level desc,id limit 100) x),'[]'),
  'serverTime',now(),'nextReset',(((now() at time zone 'UTC')::date+1)::timestamp at time zone 'UTC')
) from wizurd_private.game_accounts p where p.id=p_id;
$$;

create function wizurd_private.game_open_chest(p_account uuid,p_chest uuid)
returns jsonb language plpgsql volatile set search_path='' as $$
declare c wizurd_private.game_chests%rowtype; p wizurd_private.game_accounts%rowtype;
  slot_name text; tier_name text; item_name text; new_item jsonb; roll numeric:=random(); bonus integer; power integer; equipped boolean;
begin
  select * into p from wizurd_private.game_accounts where id=p_account for update;
  select * into c from wizurd_private.game_chests where id=p_chest and account_id=p_account for update;
  if not found then return jsonb_build_object('error','CHEST_NOT_FOUND'); end if;
  if c.opened_at is not null then return jsonb_build_object('item',c.item,'equipped',false,'alreadyOpened',true); end if;
  slot_name:=(array['staff','hat','robe','boots','amulet'])[1+floor(random()*5)::integer];
  if c.source='welcome' then roll:=greatest(roll,.70); end if;
  if roll>=.98 then tier_name:='legendary';bonus:=10;
  elsif roll>=.90 then tier_name:='epic';bonus:=7;
  elsif roll>=.65 then tier_name:='rare';bonus:=4;
  else tier_name:='common';bonus:=1; end if;
  power:=c.level+bonus;
  item_name:=case slot_name when 'staff' then (array['Hazel staff','Moonwood staff','Ember staff','Starfall staff'])[case tier_name when 'common' then 1 when 'rare' then 2 when 'epic' then 3 else 4 end]
    when 'hat' then (array['Worn hat','Skull hat','Moss crown','Astral crown'])[case tier_name when 'common' then 1 when 'rare' then 2 when 'epic' then 3 else 4 end]
    when 'robe' then (array['Linen robe','Warden robe','Emberweave','Nightfall robe'])[case tier_name when 'common' then 1 when 'rare' then 2 when 'epic' then 3 else 4 end]
    when 'boots' then (array['Trail boots','Swift boots','Cloudwalkers','Starstriders'])[case tier_name when 'common' then 1 when 'rare' then 2 when 'epic' then 3 else 4 end]
    else (array['River stone','Moon pendant','Phoenix charm','Eclipse amulet'])[case tier_name when 'common' then 1 when 'rare' then 2 when 'epic' then 3 else 4 end] end;
  new_item:=jsonb_build_object('id',c.id,'slot',slot_name,'name',item_name,'power',power,'tier',tier_name,'art',slot_name);
  equipped:=power>coalesce((p.equipment#>>array[slot_name,'power'])::integer,0);
  update wizurd_private.game_chests set item=new_item,opened_at=now(),tier=tier_name where id=c.id;
  if equipped then update wizurd_private.game_accounts set equipment=jsonb_set(equipment,array[slot_name],new_item,true) where id=p_account; end if;
  return jsonb_build_object('item',new_item,'equipped',equipped,'alreadyOpened',false);
end $$;

create function public.wizurd_gateway(p_action text,p_payload jsonb default '{}',p_token text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare p wizurd_private.game_accounts%rowtype; sid uuid; token text; expires timestamptz;
  login_name text:=lower(trim(coalesce(p_payload->>'login',''))); display_name text:=trim(coalesce(p_payload->>'name',''));
  action text:=coalesce(p_action,''); result jsonb; opened jsonb:='[]'; c record; chosen jsonb; battle jsonb;
  bucket_no integer; bucket_row wizurd_private.game_login_buckets%rowtype; failures integer;
begin
  if p_payload is null or jsonb_typeof(p_payload)<>'object' or octet_length(p_payload::text)>4096 then
    return jsonb_build_object('ok',false,'error',jsonb_build_object('code','BAD_REQUEST','message','Invalid request.')); end if;
  if action='login' then
    if login_name !~ '^[a-z0-9_]{3,24}$' or octet_length(coalesce(p_payload->>'password','')) not between 1 and 72 then
      return jsonb_build_object('ok',false,'error',jsonb_build_object('code','LOGIN_FAILED','message','Incorrect login or password.')); end if;
    if display_name<>'' and (char_length(display_name) not between 2 and 18 or display_name ~ '[[:cntrl:]]') then
      return jsonb_build_object('ok',false,'error',jsonb_build_object('code','INVALID_NAME','message','Use 2–18 characters.')); end if;
    -- Canonical order: acquire the Wizurd-only global lock before account locks.
    -- Ten test players keep this simple; future scale should split the lock domains.
    perform pg_advisory_xact_lock(hashtextextended('wizurd-prototype-daily',0));
    select * into p from wizurd_private.game_accounts where login=login_name for update;
    if not found then
      bucket_no:=get_byte(extensions.digest(login_name,'sha256'),0)%64;
      insert into wizurd_private.game_login_buckets(bucket) values(bucket_no) on conflict do nothing;
      select * into bucket_row from wizurd_private.game_login_buckets where bucket=bucket_no for update;
      if bucket_row.window_start<now()-interval '5 minutes' then
        update wizurd_private.game_login_buckets set attempts=1,window_start=now() where bucket=bucket_no;
      elsif bucket_row.attempts<6 then update wizurd_private.game_login_buckets set attempts=attempts+1 where bucket=bucket_no; end if;
      return jsonb_build_object('ok',false,'error',jsonb_build_object('code','LOGIN_FAILED','message','Incorrect login or password.'));
    end if;
    if p.locked_until>now() then
      return jsonb_build_object('ok',false,'error',jsonb_build_object('code','LOGIN_FAILED','message','Incorrect login or password.')); end if;
    if extensions.crypt(p_payload->>'password',p.password_hash)<>p.password_hash then
      failures:=case when p.locked_until is not null and p.locked_until<=now() then 1 else p.login_failures+1 end;
      update wizurd_private.game_accounts set login_failures=failures,
        locked_until=case when failures>=5 then now()+interval '5 minutes' else null end where id=p.id;
      return jsonb_build_object('ok',false,'error',jsonb_build_object('code','LOGIN_FAILED','message','Incorrect login or password.'));
    end if;
    update wizurd_private.game_accounts set login_failures=0,locked_until=null,last_seen_at=now(),
      name=case when display_name='' then name else display_name end where id=p.id;
    perform wizurd_private.game_tick();
    token:=encode(extensions.gen_random_bytes(32),'hex');expires:=now()+interval '7 days';
    insert into wizurd_private.game_sessions(token_hash,account_id,expires_at) values(extensions.digest(token,'sha256'),p.id,expires);
    delete from wizurd_private.game_sessions where token_hash in (
      select token_hash from wizurd_private.game_sessions where account_id=p.id order by created_at desc offset 8
    );
    return jsonb_build_object('ok',true,'data',wizurd_private.game_state(p.id),'session',jsonb_build_object('token',token,'expiresAt',expires));
  end if;

  if p_token is null or p_token !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok',false,'error',jsonb_build_object('code','UNAUTHORIZED','message','Please log in.')); end if;
  select account_id into sid from wizurd_private.game_sessions where token_hash=extensions.digest(p_token,'sha256') and expires_at>now();
  if sid is null then return jsonb_build_object('ok',false,'error',jsonb_build_object('code','UNAUTHORIZED','message','Please log in.')); end if;
  if action='logout' then
    delete from wizurd_private.game_sessions where token_hash=extensions.digest(p_token,'sha256');
    return jsonb_build_object('ok',true);
  end if;
  if action not in ('state','rename','style','open_chest','open_all','practice','hunt') then
    return jsonb_build_object('ok',false,'error',jsonb_build_object('code','BAD_ACTION','message','Unknown action.')); end if;
  perform wizurd_private.game_tick();
  select * into p from wizurd_private.game_accounts where id=sid for update;
  if action='rename' then
    if char_length(display_name) not between 2 and 18 or display_name ~ '[[:cntrl:]]' then
      return jsonb_build_object('ok',false,'error',jsonb_build_object('code','INVALID_NAME','message','Use 2–18 characters.')); end if;
    update wizurd_private.game_accounts set name=display_name where id=sid;
  elsif action='style' then
    if coalesce(p_payload->>'style','') not in ('balanced','aggressive','defensive') then
      return jsonb_build_object('ok',false,'error',jsonb_build_object('code','INVALID_STYLE','message','Choose a fighting style.')); end if;
    update wizurd_private.game_accounts set style=p_payload->>'style' where id=sid;
  elsif action='open_chest' then
    if coalesce(p_payload->>'id','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
      return jsonb_build_object('ok',false,'error',jsonb_build_object('code','CHEST_NOT_FOUND','message','Chest unavailable.')); end if;
    result:=wizurd_private.game_open_chest(sid,(p_payload->>'id')::uuid);
    if result?'error' then return jsonb_build_object('ok',false,'error',jsonb_build_object('code','CHEST_NOT_FOUND','message','Chest unavailable.')); end if;
    opened:=jsonb_build_array(result);
  elsif action='open_all' then
    for c in select id from wizurd_private.game_chests where account_id=sid and opened_at is null order by created_at,id limit 20 loop
      opened:=opened||jsonb_build_array(wizurd_private.game_open_chest(sid,c.id));
    end loop;
  elsif action='hunt' then
    -- A durable slot makes HTTP retries idempotent. Hunting never changes rating.
    select replay into battle from wizurd_private.game_battles where account_id=sid and day=(now() at time zone 'UTC')::date and slot=4;
    if battle is null then
      chosen:=wizurd_private.game_monster(p.level+1,(array['goblin','slime','bat'])[1+floor(random()*3)::integer]);
      battle:=wizurd_private.game_simulate(wizurd_private.game_snapshot(sid),chosen,'hunt',true);
      battle:=battle||jsonb_build_object('day',(now() at time zone 'UTC')::date,'slot',4);
      insert into wizurd_private.game_battles(id,account_id,day,slot,replay)
      values((battle->>'id')::uuid,sid,(now() at time zone 'UTC')::date,4,battle);
      if battle->>'outcome'='victory' then
        insert into wizurd_private.game_chests(account_id,battle_id,source,level,tier)
        values(sid,(battle->>'id')::uuid,'battle',p.level,'common');
      end if;
    end if;
  elsif action='practice' then
    if p.last_practice_at>now()-interval '1 second' then
      return jsonb_build_object('ok',false,'error',jsonb_build_object('code','RATE_LIMIT','message','Wait a moment.')); end if;
    if coalesce(p_payload->>'opponentId','') ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
      chosen:=wizurd_private.game_snapshot((p_payload->>'opponentId')::uuid);
      if chosen->>'id'=sid::text then chosen:=null; end if;
    end if;
    if chosen is null then chosen:=wizurd_private.game_monster(p.level,(array['goblin','slime','bat'])[1+floor(random()*3)::integer]); end if;
    battle:=wizurd_private.game_simulate(wizurd_private.game_snapshot(sid),chosen,'practice',chosen->>'kind'<>'wizard');
    update wizurd_private.game_accounts set last_practice_at=now() where id=sid;
  end if;
  return jsonb_strip_nulls(jsonb_build_object('ok',true,'data',wizurd_private.game_state(sid),'opened',opened,'battle',battle));
end $$;

-- Restrict ONLY the newly introduced game_ helpers and gateway, never settings.
do $$ declare f record; begin
  for f in select p.oid::regprocedure signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where (n.nspname='wizurd_private' and p.proname like 'game_%') or (n.nspname='public' and p.proname='wizurd_gateway') loop
    execute format('alter function %s owner to wizurd_game_owner',f.signature);
    execute format('revoke all on function %s from public,anon,authenticated,service_role',f.signature);
  end loop;
end $$;
grant execute on function public.wizurd_gateway(text,jsonb,text) to anon,authenticated;
revoke create on schema wizurd_private, public from wizurd_game_owner;
comment on function public.wizurd_gateway(text,jsonb,text) is 'Wizurd prototype custom-auth gateway. Verifies own password/session tokens; no Supabase Auth or Mortplash access.';
