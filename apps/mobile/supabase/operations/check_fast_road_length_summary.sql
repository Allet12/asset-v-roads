-- Read-only operator check after installation. No source or summary rows change.
select entity_id,
 summary->>'totalKm' as total_km,
 (select s->>'km' from jsonb_array_elements(summary->'surfaces') s where s->>'surface'='Gravel') as unpaved_km,
 (select s->>'km' from jsonb_array_elements(summary->'surfaces') s where s->>'surface'='Paved') as paved_km,
 summary->>'roadCount' as road_count
from (select entity_id,public.assetv_road_length_summary_v1(entity_id) as summary
 from (select distinct entity_id from public.assetv_road_length_totals_v1) e) results;

-- Database execution only; excludes device/network/Edge Function cold-start time.
explain (analyze,buffers)
select public.assetv_road_length_summary_v1(
 (select entity_id from public.assetv_road_length_totals_v1 limit 1)
);
