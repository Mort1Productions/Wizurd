-- Fair seeded initiative for equal-speed opponents. Saved version 1 replays remain unchanged.
create or replace function wizurd_private.game_simulate(p_hero jsonb,p_enemy jsonb,p_source text,p_pet boolean default false,p_seed integer default null)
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
  if (p_enemy#>>'{stats,speed}')::integer>(p_hero#>>'{stats,speed}')::integer
    or ((p_enemy#>>'{stats,speed}')::integer=(p_hero#>>'{stats,speed}')::integer and wizurd_private.game_random(seed,-1)<.5) then
    order_ids:=case when p_pet then array['enemy','wizard','chicken'] else array['enemy','wizard'] end;
  else order_ids:=case when p_pet then array['wizard','chicken','enemy'] else array['wizard','enemy'] end; end if;
  while hero_hp>0 and enemy_hp>0 and round_no<40 loop
    round_no:=round_no+1;
    foreach attacker in array order_ids loop
      exit when hero_hp<=0 or enemy_hp<=0;
      if attacker='enemy' then target:='wizard'; atk:=(p_enemy#>>'{stats,magic}')::integer; def:=(p_hero#>>'{stats,armor}')::integer;
      elsif attacker='chicken' then target:='enemy'; atk:=3; def:=0;
      else target:='enemy'; atk:=(p_hero#>>'{stats,magic}')::integer; def:=(p_enemy#>>'{stats,armor}')::integer; end if;
      critical:=attacker<>'chicken' and wizurd_private.game_random(seed,i*2)<.10;
      d:=greatest(2,atk-floor(def*.45)::integer+floor(wizurd_private.game_random(seed,i*2+1)*5)::integer-2);
      if critical and attacker<>'chicken' then d:=round(d*1.5); end if;
      if target='wizard' then hero_hp:=greatest(0,hero_hp-d); hp:=hero_hp; else enemy_hp:=greatest(0,enemy_hp-d); hp:=enemy_hp; end if;
      events:=events||jsonb_build_array(jsonb_build_object('actorId',attacker,'targetId',target,'damage',d,
        'remainingHealth',hp,'at',380+i*780,'impactAt',710+i*780,'round',round_no,'variant',round_no%2=0,'critical',critical));
      i:=i+1;
    end loop;
  end loop;
  return jsonb_build_object('id',battle_id,'seed',seed,'rulesVersion',2,'rng','md5-v1','opponent',p_enemy->>'kind',
    'opponentName',p_enemy->>'name','source',p_source,'actors',actors,'events',events,
    'duration',710+greatest(0,i-1)*780+1000,
    'outcome',case when enemy_hp=0 then 'victory' when hero_hp=0 then 'defeat' else 'draw' end,
    'createdAt',now(),'snapshot',jsonb_build_object('hero',p_hero,'enemy',p_enemy));
end $$;
