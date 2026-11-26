-- Add a Wizurd-only settings area. Existing Mortplash objects are not altered.
set lock_timeout = '3s';
set statement_timeout = '15s';

create role wizurd_settings_reader nologin noinherit nobypassrls;
create role wizurd_settings_admin nologin noinherit nobypassrls;

create schema wizurd_private authorization postgres;
revoke all on schema wizurd_private from public, anon, authenticated, service_role;
grant usage on schema wizurd_private to wizurd_settings_reader, wizurd_settings_admin;

create table wizurd_private.server_settings (
  key text primary key check (key ~ '^[a-z][a-z0-9_]{0,63}$'),
  value jsonb not null check (jsonb_typeof(value) = 'object'),
  updated_at timestamptz not null default now()
);
comment on schema wizurd_private is 'Private Wizurd namespace. Keep separate from mortplash_private and do not expose it directly through the Data API.';
comment on table wizurd_private.server_settings is 'Wizurd-only configuration. Runtime reader has SELECT only; settings admin has SELECT, INSERT and UPDATE. No project-wide app credentials are granted access.';

revoke all on wizurd_private.server_settings from public, anon, authenticated, service_role;
grant select on wizurd_private.server_settings to wizurd_settings_reader;
grant select, insert, update on wizurd_private.server_settings to wizurd_settings_admin;

alter table wizurd_private.server_settings enable row level security;
create policy wizurd_settings_reader_select on wizurd_private.server_settings
  for select to wizurd_settings_reader using (true);
create policy wizurd_settings_admin_select on wizurd_private.server_settings
  for select to wizurd_settings_admin using (true);
create policy wizurd_settings_admin_insert on wizurd_private.server_settings
  for insert to wizurd_settings_admin with check (jsonb_typeof(value) = 'object');
create policy wizurd_settings_admin_update on wizurd_private.server_settings
  for update to wizurd_settings_admin using (true) with check (jsonb_typeof(value) = 'object');

create function wizurd_private.touch_server_settings()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $function$
begin
  new.updated_at := statement_timestamp();
  return new;
end;
$function$;
revoke all on function wizurd_private.touch_server_settings() from public, anon, authenticated, service_role, wizurd_settings_reader;
grant execute on function wizurd_private.touch_server_settings() to wizurd_settings_admin;
create trigger wizurd_server_settings_updated_at
before update on wizurd_private.server_settings
for each row execute function wizurd_private.touch_server_settings();

insert into wizurd_private.server_settings(key, value)
values ('game', '{"chicken_enabled":true,"resurrection_enabled":true,"sound_enabled":true}'::jsonb);

alter default privileges for role postgres in schema wizurd_private
  revoke all on tables from public, anon, authenticated, service_role;
alter default privileges for role postgres in schema wizurd_private
  revoke all on functions from public, anon, authenticated, service_role;
