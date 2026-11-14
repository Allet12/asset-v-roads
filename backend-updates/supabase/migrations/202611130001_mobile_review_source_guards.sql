-- Coordinate this migration with the source_capture_updated_at API changes.
-- No existing payloads, reviews, or official results are changed.
begin;
alter table public.assetv_road_assessment_reviews add column if not exists source_capture_updated_at timestamptz;
alter table public.assetv_tmh19_inspection_reviews add column if not exists source_capture_updated_at timestamptz;
create or replace function public.assetv_lock_review_source_v1() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare capture_id_value uuid; source_row public.domain_captures%rowtype;
begin
 if tg_table_name = 'assetv_road_assessment_reviews' then capture_id_value := new.draft_id;
 else capture_id_value := new.capture_id; end if;
 perform pg_advisory_xact_lock(hashtextextended(capture_id_value::text, 0));
 select * into source_row from public.domain_captures where id = capture_id_value;
 if not found or source_row.entity_id <> new.entity_id then raise exception 'REVIEW_SOURCE_NOT_FOUND'; end if;
 if source_row.captured_by is null or source_row.captured_by = new.reviewer_id then raise exception 'SELF_APPROVAL_BLOCKED'; end if;
 if new.source_capture_updated_at is null or source_row.updated_at <> new.source_capture_updated_at then
  raise exception 'REVIEW_SOURCE_CHANGED_RELOAD';
 end if;
 return new;
end $$;
create or replace function public.assetv_preserve_reviewed_capture_v1() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
 if new.payload is not distinct from old.payload and new.evidence_ids is not distinct from old.evidence_ids
    and new.asset_id is not distinct from old.asset_id and new.capture_type is not distinct from old.capture_type
    and new.captured_by is not distinct from old.captured_by and new.entity_id is not distinct from old.entity_id
    and new.capture_profile is not distinct from old.capture_profile and new.captured_at is not distinct from old.captured_at
    and new.source_context is not distinct from old.source_context then return new; end if;
 perform pg_advisory_xact_lock(hashtextextended(old.id::text, 0));
 if exists(select 1 from public.assetv_road_assessment_reviews where draft_id=old.id)
    or exists(select 1 from public.assetv_tmh19_inspection_reviews where capture_id=old.id) then
  raise exception 'CAPTURE_ALREADY_REVIEWED';
 end if;
 return new;
end $$;
drop trigger if exists assetv_road_review_source_v1 on public.assetv_road_assessment_reviews;
create trigger assetv_road_review_source_v1 before insert on public.assetv_road_assessment_reviews
 for each row execute function public.assetv_lock_review_source_v1();
drop trigger if exists assetv_tmh19_review_source_v1 on public.assetv_tmh19_inspection_reviews;
create trigger assetv_tmh19_review_source_v1 before insert on public.assetv_tmh19_inspection_reviews
 for each row execute function public.assetv_lock_review_source_v1();
drop trigger if exists assetv_reviewed_capture_immutable_v1 on public.domain_captures;
create trigger assetv_reviewed_capture_immutable_v1 before update on public.domain_captures
 for each row execute function public.assetv_preserve_reviewed_capture_v1();
revoke all on function public.assetv_lock_review_source_v1() from public;
revoke all on function public.assetv_preserve_reviewed_capture_v1() from public;

-- Transactional maker/checker decisions: lock and apply the register change together.
create or replace function public.assetv_decide_approval_v1(
 p_entity uuid,p_approval uuid,p_actor uuid,p_type text,p_decision text,p_comment text
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare a public.approvals%rowtype; actor_role text; loc_name text; loc_id uuid; custodian text; asset_row public.assets%rowtype;
begin
 select role into actor_role from public.users where id=p_actor and entity_id=p_entity and active=true;
 if actor_role is null or actor_role not in ('System Administrator','Administrator','Supervisor / Approver') then raise exception 'FORBIDDEN'; end if;
 if p_decision not in ('Approved','Rejected') then raise exception 'INVALID_DECISION'; end if;
 select * into a from public.approvals where id=p_approval and entity_id=p_entity and type=p_type for update;
 if not found then raise exception 'NOT_FOUND'; end if;
 if a.maker_id=p_actor then raise exception 'SELF_APPROVAL_BLOCKED'; end if;
 if a.status<>'Pending' then raise exception 'ALREADY_DECIDED'; end if;
 if p_decision='Approved' and a.asset_id is not null then
  select * into asset_row from public.assets where id=a.asset_id and entity_id=p_entity for update;
  if not found then raise exception 'ASSET_NOT_FOUND'; end if;
  if p_type='Transfer' then
   loc_name:=coalesce(nullif(a.payload->>'destinationLocation',''),nullif(a.payload->>'location',''));
   if nullif(btrim(loc_name),'') is not null then
    perform pg_advisory_xact_lock(hashtextextended(p_entity::text||lower(loc_name),1));
    select id into loc_id from public.locations where entity_id=p_entity and lower(name)=lower(loc_name) order by id limit 1;
    if loc_id is null then insert into public.locations(entity_id,name) values(p_entity,loc_name) returning id into loc_id; end if;
   end if;
   custodian:=coalesce(nullif(a.payload->>'newCustodian',''),nullif(a.payload->>'custodian',''),nullif(a.payload->>'borrower',''),asset_row.current_custodian_name);
   update public.assets set location_id=coalesce(loc_id,location_id),current_custodian_name=custodian,revision=revision+1,updated_at=now() where id=asset_row.id;
   insert into public.custody_events(entity_id,asset_id,custodian_name,location_name,started_at,created_by)
    values(p_entity,asset_row.id,custodian,loc_name,coalesce(nullif(a.payload->>'effectiveDate','')::timestamptz,nullif(a.payload->>'loanStartDate','')::timestamptz,now()),p_actor);
  elsif p_type='Disposal' then
   update public.assets set status='Disposed',revision=revision+1,updated_at=now() where id=asset_row.id;
  end if;
 end if;
 update public.approvals set status=p_decision,checker_id=p_actor,decision_comment=coalesce(p_comment,''),decided_at=now() where id=a.id returning * into a;
 return to_jsonb(a);
end $$;
revoke all on function public.assetv_decide_approval_v1(uuid,uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.assetv_decide_approval_v1(uuid,uuid,uuid,text,text,text) to service_role;
create or replace function public.assetv_mobile_review_guard_status_v1() returns boolean
language sql security definer set search_path=public,pg_temp as $$
 select count(*)=3 and to_regprocedure('public.assetv_decide_approval_v1(uuid,uuid,uuid,text,text,text)') is not null
 from pg_trigger where not tgisinternal and tgenabled='O' and tgname in
 ('assetv_road_review_source_v1','assetv_tmh19_review_source_v1','assetv_reviewed_capture_immutable_v1');
$$;
revoke all on function public.assetv_mobile_review_guard_status_v1() from public,anon,authenticated;
grant execute on function public.assetv_mobile_review_guard_status_v1() to service_role;

commit;
