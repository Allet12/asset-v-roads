/* Selection-scoped read models for Asset360. These never infer an index,
 * traffic result, reviewed outcome, or physical structure from missing data. */
const asText=value=>value==null?'':String(value);
const dateOf=x=>asText(x?.payload?.observedAt||x?.payload?.surveyedAt||x?.payload?.inspectedAt||x?.captured_at||'');
const newest=(a,b)=>asText(b.created_at||b.captured_at||dateOf(b)).localeCompare(asText(a.created_at||a.captured_at||dateOf(a)));
export function groupAsset360Records(assetId,captures=[],reviews=[]){
 const id=asText(assetId);
 const source=Array.isArray(captures)?captures:[];
 const own=source.filter(x=>id&&asText(x?.asset_id)===id);
 const byKind=kind=>own.filter(x=>x.capture_type===kind).sort((a,b)=>dateOf(b).localeCompare(dateOf(a))||newest(a,b));
 const decisions=(Array.isArray(reviews)?reviews:[]).filter(x=>id&&asText(x?.asset_id)===id).sort(newest);
 const decisionByDraft=new Map();
 for(const r of decisions)if(r.draft_id&&!decisionByDraft.has(asText(r.draft_id)))decisionByDraft.set(asText(r.draft_id),r);
 const assessments=byKind('TMH9_VISUAL_DRAFT').map(x=>({...x,review:decisionByDraft.get(asText(x.id))||null}));
 return {
  assessments,signs:byKind('ROAD_SIGN'),structureInspections:byKind('TMH19_STRUCTURE_INSPECTION'),
  decisions,latestDecision:decisions[0]||null,
  latestOfficial:decisions.find(x=>x.decision==='Approved'&&x.official===true&&x.index_value!=null)||null
 };
}
export function filterLinkedStructures(assetId,roadTag,items=[]){
 const id=asText(assetId),tag=asText(roadTag);
 const seen=new Set();
 return (Array.isArray(items)?items:[]).filter(x=>{
  const meta=x?.domain_metadata||x?.domainMetadata||{};
  const linked=(tag&&asText(meta.parentRoadId)===tag)||(id&&asText(x?.parent_asset_id)===id);
  if(!linked||!x?.id||seen.has(x.id)||x.capture_profile!=='civil-structure')return false;
  seen.add(x.id);return true;
 }).sort((a,b)=>asText(a.asset_tag).localeCompare(asText(b.asset_tag)));
}
export function groupStructureInspections(captures=[]){
 const map=new Map();
 for(const row of captures){
  const p=row.payload||{},id=asText(p.inspectionId||row.id);
  if(!map.has(id))map.set(id,{id,date:asText(p.inspectedAt||row.captured_at),inspector:asText(row.captured_by_name||row.captured_by)||'Assessor identity unavailable',items:[],status:asText(row.status)});
  map.get(id).items.push({item:asText(p.item),degree:p.degree,extent:p.extent,urgency:p.urgency,
    assessmentState:asText(p.assessmentState||'Not recorded'),comment:asText(p.comment),sourceCapture:row});
 }
 return [...map.values()].sort((a,b)=>b.date.localeCompare(a.date));
}
