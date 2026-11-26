do $test$
declare config jsonb;
begin
  perform set_config('role','wizurd_settings_reader',true);
  select value into config from wizurd_private.server_settings where key='game';
  if config is null then raise exception 'Reader cannot read Wizurd settings'; end if;
  if has_schema_privilege(current_user,'mortplash_private','USAGE') then raise exception 'Reader can access Mortplash schema'; end if;
  if exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='mortplash_private' and c.relkind in ('r','p') and has_table_privilege(current_user,c.oid,'SELECT,INSERT,UPDATE,DELETE')) then raise exception 'Reader has Mortplash table access'; end if;
  begin
    update wizurd_private.server_settings set value=value where key='game';
    raise exception 'Reader unexpectedly has write access';
  exception when insufficient_privilege then null;
  end;
  perform set_config('role','wizurd_settings_admin',true);
  if has_schema_privilege(current_user,'mortplash_private','USAGE') then raise exception 'Wizurd admin can access Mortplash'; end if;
  if exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='mortplash_private' and c.relkind in ('r','p') and has_table_privilege(current_user,c.oid,'SELECT,INSERT,UPDATE,DELETE')) then raise exception 'Wizurd admin has Mortplash table access'; end if;
  if has_table_privilege(current_user,'wizurd_private.server_settings','DELETE') then raise exception 'Admin unexpectedly has delete access'; end if;
  begin
    update wizurd_private.server_settings set value=jsonb_set(value,'{isolation_check}','true'::jsonb) where key='game';
    select value into config from wizurd_private.server_settings where key='game';
    if config->>'isolation_check' <> 'true' then raise exception 'Admin update failed'; end if;
    raise exception using errcode='WZ001', message='Rollback temporary Wizurd-only verification update';
  exception when sqlstate 'WZ001' then null;
  end;
  perform set_config('role','anon',true);
  begin
    perform 1 from wizurd_private.server_settings limit 1;
    raise exception 'Anon can read private settings';
  exception when insufficient_privilege then null;
  end;
  perform set_config('role','authenticated',true);
  begin
    perform 1 from wizurd_private.server_settings limit 1;
    raise exception 'Shared authenticated role can read private settings';
  exception when insufficient_privilege then null;
  end;
  perform set_config('role','service_role',true);
  begin
    perform 1 from wizurd_private.server_settings limit 1;
    raise exception 'Shared service role can read private settings';
  exception when insufficient_privilege then null;
  end;
  perform set_config('role','postgres',true);
end;
$test$;
select true as isolation_checks_passed,key,value from wizurd_private.server_settings where key='game';
