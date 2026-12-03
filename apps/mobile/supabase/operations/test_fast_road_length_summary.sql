-- Optional operator test after installation; never run with SQL Editor automatic RLS additions.
-- Uses temporary fixtures only and rolls back their derived changes.
begin;
set local lock_timeout='5s';
set local statement_timeout='120s';
-- Exercise the real trigger function against isolated temporary road fixtures.
-- All fixture and derived changes are rolled back before commit; no real road is
-- inserted, updated, deleted or truncated by these tests.
savepoint assetv_length_probe;
create temporary table assetv_length_probe_roads_v1(
 id integer primary key,entity_id uuid,capture_profile text,domain_metadata jsonb
) on commit drop;
create trigger probe_insert after insert on pg_temp.assetv_length_probe_roads_v1
 referencing new table as new_roads for each statement execute function public.assetv_maintain_road_length_totals_v1();
create trigger probe_update after update on pg_temp.assetv_length_probe_roads_v1
 referencing old table as old_roads new table as new_roads for each statement execute function public.assetv_maintain_road_length_totals_v1();
create trigger probe_delete after delete on pg_temp.assetv_length_probe_roads_v1
 referencing old table as old_roads for each statement execute function public.assetv_maintain_road_length_totals_v1();
create trigger probe_truncate after truncate on pg_temp.assetv_length_probe_roads_v1
 for each statement execute function public.assetv_maintain_road_length_totals_v1();
do $probe$
declare first_entity uuid; other_entity uuid; result jsonb;
begin
 loop first_entity:=gen_random_uuid();exit when not exists(select 1 from public.assetv_road_length_totals_v1 where entity_id=first_entity);end loop;
 loop other_entity:=gen_random_uuid();exit when other_entity<>first_entity and not exists(select 1 from public.assetv_road_length_totals_v1 where entity_id=other_entity);end loop;
 insert into pg_temp.assetv_length_probe_roads_v1 values
 (1,first_entity,'road-linear','{"roadSurface":"Gravel","startKm":0,"endKm":2}'),
 (2,first_entity,'road-linear','{"roadSurface":"Paved","lengthKm":1}'),
 (3,first_entity,'road-linear','{"roadSurface":"Gravel","startKm":5,"lengthKm":9}'),
 (4,first_entity,'civil-structure','{"lengthKm":99}'),
 (5,other_entity,'road-linear','{"roadSurface":"Gravel","lengthKm":7}');
 result:=public.assetv_road_length_summary_v1(first_entity);
 if (result->>'totalKm')::numeric<>3 or (result->>'roadCount')::bigint<>3 or (result->>'withoutLength')::bigint<>1 then
  raise exception 'Road summary INSERT/missing-length self-test failed';end if;
 if (public.assetv_road_length_summary_v1(other_entity)->>'totalKm')::numeric<>7 then
  raise exception 'Road summary municipality isolation self-test failed';end if;
 update pg_temp.assetv_length_probe_roads_v1 set domain_metadata='{"roadSurface":"Paved","roadSurfaceSubtype":"Flexible Pavement","startKm":0,"endKm":4}' where id=1;
 if (public.assetv_road_length_summary_v1(first_entity)->>'totalKm')::numeric<>5 then
  raise exception 'Road summary surface/length UPDATE self-test failed';end if;
 update pg_temp.assetv_length_probe_roads_v1 set domain_metadata='{"roadSurface":"Paved","startKm":5,"endKm":3,"lengthKm":88}' where id=2;
 result:=public.assetv_road_length_summary_v1(first_entity);
 if (result->>'totalKm')::numeric<>4 or (result->>'withoutLength')::bigint<>2 then
  raise exception 'Road summary invalid-chainage self-test failed';end if;
 update pg_temp.assetv_length_probe_roads_v1 set domain_metadata='{"roadSurface":"Paved","lengthKm":0}' where id=2;
 if (public.assetv_road_length_summary_v1(first_entity)->>'withoutLength')::bigint<>1 then
  raise exception 'Road summary recorded-zero self-test failed';end if;
 update pg_temp.assetv_length_probe_roads_v1 set capture_profile='civil-structure' where id=1;
 result:=public.assetv_road_length_summary_v1(first_entity);
 if (result->>'totalKm')::numeric<>0 or (result->>'roadCount')::bigint<>2 then
  raise exception 'Road summary capture-profile change self-test failed';end if;
 update pg_temp.assetv_length_probe_roads_v1 set entity_id=other_entity where id=3;
 result:=public.assetv_road_length_summary_v1(other_entity);
 if (result->>'totalKm')::numeric<>7 or (result->>'roadCount')::bigint<>2 or (result->>'withoutLength')::bigint<>1 then
  raise exception 'Road summary municipality move self-test failed';end if;
 delete from pg_temp.assetv_length_probe_roads_v1 where entity_id=first_entity;
 if (public.assetv_road_length_summary_v1(first_entity)->>'roadCount')::bigint<>0
 or (public.assetv_road_length_summary_v1(other_entity)->>'totalKm')::numeric<>7 then
  raise exception 'Road summary DELETE/isolation self-test failed';end if;
 truncate pg_temp.assetv_length_probe_roads_v1;
 if exists(select 1 from public.assetv_road_length_totals_v1) then
  raise exception 'Road summary TRUNCATE self-test failed';end if;
end;
$probe$;
rollback to savepoint assetv_length_probe;
release savepoint assetv_length_probe;
commit;
