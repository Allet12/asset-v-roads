-- Faster recorded road kilometres; preserves the existing RPC and length rules.
-- Prerequisite: 202612010001_road_length_summary.sql is already installed.
-- Only derived summary rows are written. No roads, evidence or accounts change.
-- One-time seeding blocks road writers; reads continue. Run outside bulk imports.
begin;
set local lock_timeout='5s';
set local statement_timeout='120s';

-- Hold the same source snapshot through seeding and trigger installation.
lock table public.assets in share row exclusive mode;

do $setup$
declare definition text;
begin
 if not exists(select 1 from pg_class where oid='public.assets'::regclass and relkind='r' and not relispartition)
 or exists(select 1 from pg_inherits where inhparent='public.assets'::regclass or inhrelid='public.assets'::regclass) then
  raise exception 'This migration requires the existing non-partitioned assets table.';
 end if;
 if to_regprocedure('public.assetv_recorded_road_km_v1(jsonb)') is null
 or to_regprocedure('public.assetv_road_length_summary_v1(uuid)') is null then
  raise exception 'Install the existing road-length summary migration first.';
 end if;
 if to_regprocedure('public.assetv_road_length_summary_uncached_v1(uuid)') is null then
  definition:=pg_get_functiondef('public.assetv_road_length_summary_v1(uuid)'::regprocedure);
  if position('FUNCTION public.assetv_road_length_summary_v1(' in definition)=0 then
   raise exception 'Unexpected summary definition; no changes were applied.';
  end if;
  execute replace(definition,'FUNCTION public.assetv_road_length_summary_v1(',
   'FUNCTION public.assetv_road_length_summary_uncached_v1(');
 end if;
end;
$setup$;
revoke all on function public.assetv_road_length_summary_uncached_v1(uuid) from public,anon,authenticated;
grant execute on function public.assetv_road_length_summary_uncached_v1(uuid) to service_role;

create table if not exists public.assetv_road_length_totals_v1(
 entity_id uuid not null,
 surface text not null check(surface in ('Paved','Gravel','Other')),
 subcategory text not null,
 road_count bigint not null default 0 check(road_count>=0),
 without_length bigint not null default 0 check(without_length>=0 and without_length<=road_count),
 km numeric not null default 0 check(km>=0),
 primary key(entity_id,surface,subcategory),
 check(road_count<>0 or (without_length=0 and km=0))
);
alter table public.assetv_road_length_totals_v1 enable row level security;
revoke all on table public.assetv_road_length_totals_v1 from public,anon,authenticated,service_role;
grant select on table public.assetv_road_length_totals_v1 to service_role;

create or replace function public.assetv_road_length_bucket_v1(meta jsonb)
returns table(surface text,subcategory text,km numeric)
language sql immutable security invoker set search_path='' as $bucket$
 select
    case lower(btrim(coalesce(meta->>'roadSurface','')))
      when 'paved' then 'Paved' when 'gravel' then 'Gravel' else 'Other' end as surface,
    case lower(btrim(coalesce(meta->>'roadSurfaceSubtype','')))
      when '' then 'Not specified' when 'earth' then 'Earth'
      when 'ashfield' then 'Ashfield' when 'reflect' then 'Reflect' when 'lock' then 'Lock'
      when 'block paved' then 'Block Paved' when 'flex pave' then 'Flex Pave'
      when 'concrete' then 'Concrete'
      else left(btrim(meta->>'roadSurfaceSubtype'),80) end as subcategory,
    public.assetv_recorded_road_km_v1(coalesce(meta,'{}'::jsonb)) as km
$bucket$;
revoke all on function public.assetv_road_length_bucket_v1(jsonb) from public,anon,authenticated,service_role;

-- Aggregate a complete statement once (including bulk import/update/delete).
-- The signed deltas use exact numeric sums; rounding happens only in the RPC.
create or replace function public.assetv_maintain_road_length_totals_v1()
returns trigger language plpgsql security definer set search_path='' as $maintain$
declare source_sql text; delta record;
begin
 if tg_op='TRUNCATE' then
  delete from public.assetv_road_length_totals_v1;
  return null;
 elsif tg_op='INSERT' then
  source_sql:='select entity_id,domain_metadata,1 as sign from new_roads where capture_profile=''road-linear'' and entity_id is not null';
 elsif tg_op='DELETE' then
  source_sql:='select entity_id,domain_metadata,-1 as sign from old_roads where capture_profile=''road-linear'' and entity_id is not null';
 elsif tg_op='UPDATE' then
  source_sql:='select entity_id,domain_metadata,1 as sign from new_roads where capture_profile=''road-linear'' and entity_id is not null union all select entity_id,domain_metadata,-1 as sign from old_roads where capture_profile=''road-linear'' and entity_id is not null';
 else
  raise exception 'Unexpected road summary event';
 end if;
 for delta in execute
  'with changes as ('||source_sql||'), projected as (
   select a.entity_id,a.sign,b.* from changes a
   cross join lateral public.assetv_road_length_bucket_v1(a.domain_metadata) b
  ) select entity_id,surface,subcategory,sum(sign)::bigint as roads,
   sum(sign*(km is null)::integer)::bigint as missing,
   coalesce(sum(sign*km),0) as km
   from projected group by entity_id,surface,subcategory
   having sum(sign)<>0 or sum(sign*(km is null)::integer)<>0 or coalesce(sum(sign*km),0)<>0
   order by entity_id,surface collate "C",subcategory collate "C"'
 loop
  -- Insert a valid zero bucket before applying a signed delta. This avoids
  -- negative proposed INSERT values failing constraints before ON CONFLICT.
  insert into public.assetv_road_length_totals_v1(entity_id,surface,subcategory)
   values(delta.entity_id,delta.surface,delta.subcategory) on conflict do nothing;
  update public.assetv_road_length_totals_v1 as totals
   set road_count=totals.road_count+delta.roads,
       without_length=totals.without_length+delta.missing,
       km=totals.km+delta.km
   where totals.entity_id=delta.entity_id and totals.surface=delta.surface
    and totals.subcategory=delta.subcategory;
 end loop;
 return null;
end;
$maintain$;
revoke all on function public.assetv_maintain_road_length_totals_v1() from public,anon,authenticated,service_role;

-- Rerunning the same migration reseeds under the lock without double-counting.
delete from public.assetv_road_length_totals_v1;
insert into public.assetv_road_length_totals_v1(entity_id,surface,subcategory,road_count,without_length,km)
 select a.entity_id,b.surface,b.subcategory,count(*),count(*) filter(where b.km is null),coalesce(sum(b.km),0)
 from public.assets a cross join lateral public.assetv_road_length_bucket_v1(a.domain_metadata) b
 where a.capture_profile='road-linear' and a.entity_id is not null
 group by a.entity_id,b.surface,b.subcategory;

drop trigger if exists assetv_road_lengths_insert_v1 on public.assets;
drop trigger if exists assetv_road_lengths_update_v1 on public.assets;
drop trigger if exists assetv_road_lengths_delete_v1 on public.assets;
drop trigger if exists assetv_road_lengths_truncate_v1 on public.assets;
create trigger assetv_road_lengths_insert_v1 after insert on public.assets
 referencing new table as new_roads for each statement
 execute function public.assetv_maintain_road_length_totals_v1();
create trigger assetv_road_lengths_update_v1 after update on public.assets
 referencing old table as old_roads new table as new_roads for each statement
 execute function public.assetv_maintain_road_length_totals_v1();
create trigger assetv_road_lengths_delete_v1 after delete on public.assets
 referencing old table as old_roads for each statement
 execute function public.assetv_maintain_road_length_totals_v1();
create trigger assetv_road_lengths_truncate_v1 after truncate on public.assets
 for each statement execute function public.assetv_maintain_road_length_totals_v1();

create or replace function public.assetv_road_length_summary_v1(p_entity_id uuid)
returns jsonb language sql stable security invoker
set search_path='' as $$
with grouped as (
  select surface,subcategory,road_count as roads,without_length as missing,km
  from public.assetv_road_length_totals_v1
  where entity_id=p_entity_id and road_count>0
), known(surface,subcategory) as (
  values ('Paved','Block Paved'),('Paved','Flex Pave'),('Paved','Concrete'),('Paved','Not specified'),
    ('Gravel','Earth'),('Gravel','Ashfield'),('Gravel','Reflect'),('Gravel','Lock'),('Gravel','Not specified'),
    ('Other','Not specified')
), keys as (
  select * from known union select surface,subcategory from grouped
), subcategories as (
  select k.surface,k.subcategory,coalesce(g.roads,0) as roads,coalesce(g.missing,0) as missing,
    coalesce(g.km,0) as km from keys k left join grouped g using(surface,subcategory)
), surfaces as (
  select surface,sum(roads) as roads,sum(missing) as missing,sum(km) as km,
    jsonb_agg(jsonb_build_object('name',subcategory,'km',round(km,6),'roadCount',roads,
      'withoutLength',missing) order by subcategory) as subcategories
  from subcategories group by surface
)
select jsonb_build_object('schemaVersion',1,'unit','km',
  'totalKm',(select round(coalesce(sum(km),0),6) from grouped),
  'roadCount',(select coalesce(sum(roads),0)::bigint from grouped),
  'withoutLength',(select coalesce(sum(missing),0)::bigint from grouped),
  'surfaces',(select jsonb_agg(jsonb_build_object('surface',surface,'km',round(km,6),
    'roadCount',roads,'withoutLength',missing,'subcategories',subcategories) order by surface) from surfaces));
$$;

revoke all on function public.assetv_road_length_summary_v1(uuid) from public,anon,authenticated;
grant execute on function public.assetv_road_length_summary_v1(uuid) to service_role;
-- Keep the old exact-source calculation for operator verification/rollback only.

-- Temporary fixture tests are in operations/test_fast_road_length_summary.sql.
-- This installer retains source-parity and access-control verification below.


-- Check every seeded municipality against the original full-source result.
-- A discrepancy raises an exception and prevents the installation committing.
do $verify$
declare entity uuid;
begin
 for entity in select distinct entity_id from public.assetv_road_length_totals_v1 loop
  if public.assetv_road_length_summary_v1(entity) is distinct from public.assetv_road_length_summary_uncached_v1(entity) then
   raise exception 'Precalculated road totals differ from the original source summary';
  end if;
 end loop;
 if has_table_privilege('anon','public.assetv_road_length_totals_v1','SELECT')
 or has_table_privilege('authenticated','public.assetv_road_length_totals_v1','SELECT')
 or has_function_privilege('anon','public.assetv_road_length_summary_v1(uuid)','EXECUTE')
 or has_function_privilege('authenticated','public.assetv_road_length_summary_v1(uuid)','EXECUTE') then
  raise exception 'Unexpected public access to private road totals';
 end if;
end;
$verify$;

notify pgrst,'reload schema';
commit;
