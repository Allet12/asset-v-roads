-- Restores the original summary; leaves road records and encrypted fieldwork untouched.
begin;
set local lock_timeout='5s';
lock table public.assets in share row exclusive mode;
do $rollback$
declare definition text;
begin
 if to_regprocedure('public.assetv_road_length_summary_uncached_v1(uuid)') is null then
  raise exception 'No original summary backup is available; no changes applied.';
 end if;
 definition:=pg_get_functiondef('public.assetv_road_length_summary_uncached_v1(uuid)'::regprocedure);
 if position('FUNCTION public.assetv_road_length_summary_uncached_v1(' in definition)=0 then raise exception 'Unexpected backup definition';end if;
 execute replace(definition,'FUNCTION public.assetv_road_length_summary_uncached_v1(','FUNCTION public.assetv_road_length_summary_v1(');
end;
$rollback$;
drop trigger if exists assetv_road_lengths_insert_v1 on public.assets;
drop trigger if exists assetv_road_lengths_update_v1 on public.assets;
drop trigger if exists assetv_road_lengths_delete_v1 on public.assets;
drop trigger if exists assetv_road_lengths_truncate_v1 on public.assets;
revoke all on function public.assetv_road_length_summary_v1(uuid) from public,anon,authenticated;
grant execute on function public.assetv_road_length_summary_v1(uuid) to service_role;
notify pgrst,'reload schema';
commit;
