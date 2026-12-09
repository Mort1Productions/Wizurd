-- Run unchanged immediately before and after the Wizurd migration.
-- Only metadata is hashed. Legitimate concurrent Mortplash gameplay is irrelevant.
with
rel as (
 select n.nspname,c.relname,c.relkind,c.relrowsecurity,c.relforcerowsecurity,
   pg_get_userbyid(c.relowner) owner,c.relacl::text acl,
   (select jsonb_agg(jsonb_build_object('number',a.attnum,'name',a.attname,'type',format_type(a.atttypid,a.atttypmod),'not_null',a.attnotnull,'default',pg_get_expr(d.adbin,d.adrelid),'identity',a.attidentity,'generated',a.attgenerated) order by a.attnum)
      from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped) columns,
   (select jsonb_agg(pg_get_constraintdef(x.oid,true) order by x.conname) from pg_constraint x where x.conrelid=c.oid) constraints,
   (select jsonb_agg(pg_get_indexdef(x.indexrelid) order by x.indexrelid::regclass::text) from pg_index x where x.indrelid=c.oid) indexes,
   (select jsonb_agg(jsonb_build_object('name',p.polname,'command',p.polcmd,'permissive',p.polpermissive,'roles',p.polroles,'using',pg_get_expr(p.polqual,p.polrelid),'check',pg_get_expr(p.polwithcheck,p.polrelid)) order by p.polname) from pg_policy p where p.polrelid=c.oid) policies,
   (select jsonb_agg(pg_get_triggerdef(t.oid,true) order by t.tgname) from pg_trigger t where t.tgrelid=c.oid and not t.tgisinternal) triggers
 from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='mortplash_private' and c.relkind in ('r','p','v','m','S')
),
fn as (
 select n.nspname,p.proname,pg_get_function_identity_arguments(p.oid) arguments,
   pg_get_functiondef(p.oid) definition,p.proacl::text acl,pg_get_userbyid(p.proowner) owner
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname in ('mortplash_private','public')
 and p.prokind in ('f','p')
 and p.proname not like 'wizurd_%'
),
settings as (
 select c.relacl::text acl,c.relrowsecurity,c.relforcerowsecurity,pg_get_userbyid(c.relowner) owner,
   (select jsonb_agg(jsonb_build_object('name',p.polname,'roles',p.polroles,'using',pg_get_expr(p.polqual,p.polrelid),'check',pg_get_expr(p.polwithcheck,p.polrelid)) order by p.polname) from pg_policy p where p.polrelid=c.oid) policies,
   (select jsonb_agg(pg_get_triggerdef(t.oid,true) order by t.tgname) from pg_trigger t where t.tgrelid=c.oid and not t.tgisinternal) triggers
 from pg_class c where c.oid='wizurd_private.server_settings'::regclass
)
select jsonb_build_object(
 'mortplash_relations_sha256',encode(extensions.digest(coalesce((select jsonb_agg(to_jsonb(rel) order by nspname,relname)::text from rel),'[]'),'sha256'),'hex'),
 'nonwizurd_functions_sha256',encode(extensions.digest(coalesce((select jsonb_agg(to_jsonb(fn) order by nspname,proname,arguments)::text from fn),'[]'),'sha256'),'hex'),
 'mortplash_schema_sha256',encode(extensions.digest((select jsonb_build_object('owner',pg_get_userbyid(nspowner),'acl',nspacl::text)::text from pg_namespace where nspname='mortplash_private'),'sha256'),'hex'),
 'nonwizurd_cron_sha256',encode(extensions.digest(coalesce((select jsonb_agg(to_jsonb(j) order by jobid)::text from cron.job j where jobname is null or lower(jobname) not like 'wizurd%'),'[]'),'sha256'),'hex'),
 'settings_permissions_sha256',encode(extensions.digest((select to_jsonb(settings)::text from settings),'sha256'),'hex'),
 'mortplash_relation_count',(select count(*) from rel),
 'nonwizurd_function_count',(select count(*) from fn)
) as protected_fingerprint;
