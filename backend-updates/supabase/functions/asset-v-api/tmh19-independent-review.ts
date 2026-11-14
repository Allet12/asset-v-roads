/** TMH19 independent source, evidence and engineer review contract.
 * Called only after Asset V has authenticated the user's tenant and role.
 */
const roles=new Set(['System Administrator','Administrator','Roads Engineer',
 'Asset Manager','Supervisor / Approver','Internal Audit']);
const ident=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
const signed=x=>typeof x==='string'&&x.trim().length>=10&&x.trim().length<=250;
const imageTypes=new Set(['image/jpeg','image/png','image/webp']);
async function digest(value:any){
 const bytes=new TextEncoder().encode(JSON.stringify(value));
 const hash=await crypto.subtle.digest('SHA-256',bytes);
 return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
export async function handleTmh19IndependentReview(req:Request,p:string,user:any,entityId:string,c:{
 sb:any;json:(v:any,s?:number)=>Response;fail:(v:string,s?:number)=>Response;
 body:(req:Request)=>Promise<any>;audit:(e:string,u:string,kind:string,details:any,asset?:string)=>Promise<any>
}):Promise<Response|null>{
 const listing=p==='/api/roads/tender/tmh19/reviews'&&req.method==='GET';
 const found=p.match(/^\/api\/roads\/tender\/tmh19\/inspections\/([0-9a-f-]{36})\/review$/i);
 if(!listing&&!(found&&req.method==='POST'))return null;
 if(!ident(entityId)||!ident(user?.id)||!roles.has(String(user.role||'')))return c.fail('TMH19_REVIEW_FORBIDDEN',403);
 const {sb,json,fail,audit}=c;
 if(listing){
  const {data,error}=await sb.from('assetv_tmh19_inspection_reviews')
   .select('id,capture_id,asset_id,captured_by,reviewer_id,decision,reviewer_note,engineer_signoff_ref,original_photo_count,evidence_digest,reviewed_at')
   .eq('entity_id',entityId).order('reviewed_at',{ascending:false}).limit(1000);
  if(error||!data||data.length===1000)return fail('TMH19_REVIEW_LEDGER_UNAVAILABLE_OR_INCOMPLETE',503);
  return json({items:data||[],source:'Independent signed TMH19 inspection review ledger'});
 }
 if(user.role!=='Roads Engineer')return fail('TMH19_ROADS_ENGINEER_REQUIRED',403);
 const captureId=found![1];if(!ident(captureId))return fail('INVALID_TMH19_INSPECTION_ID',422);
 const request=await c.body(req);
 if(!request||typeof request!=='object'||Array.isArray(request)||
  Object.keys(request).some(k=>!['decision','reviewerNote','engineerSignoffRef'].includes(k))||
  !['Approved','Rejected'].includes(request.decision)||
  typeof request.reviewerNote!=='string'||request.reviewerNote.trim().length<10||
  request.reviewerNote.trim().length>4000||
  (request.decision==='Approved'&&!signed(request.engineerSignoffRef)))
   return fail('SIGNED_TMH19_REVIEW_EVIDENCE_REQUIRED',422);
 const {data:ins,error:sourceError}=await sb.from('domain_captures')
  .select('id,entity_id,asset_id,capture_profile,capture_type,payload,captured_by,evidence_ids,captured_at,updated_at')
  .eq('entity_id',entityId).eq('id',captureId).maybeSingle();
 if(sourceError||!ins)return fail('TMH19_INSPECTION_NOT_FOUND',404);
 if(ins.capture_type!=='TMH19_STRUCTURE_INSPECTION'||ins.capture_profile!=='civil-structure')
  return fail('TMH19_ROAD_STRUCTURE_INSPECTION_REQUIRED',422);
 if(ins.captured_by===user.id)return fail('TMH19_SELF_REVIEW_FORBIDDEN',403);
 const {data:asset,error:assetError}=await sb.from('assets')
  .select('id,capture_profile').eq('entity_id',entityId).eq('id',ins.asset_id).maybeSingle();
 if(assetError||!asset||asset.capture_profile!=='civil-structure')
  return fail('TMH19_STRUCTURE_REGISTER_NOT_VERIFIED',409);
 const d=ins.payload||{};
 if(!['Bridge','Major Culvert','Minor Culvert','Retaining Wall','Gantry','Tunnel',
  'Low-Level Bridge','Low-Level River Crossing','Light Mast'].includes(d.structureType)||
  !['Assessed','Not inspected','Not applicable'].includes(d.assessmentState)||
  !d.inspectedAt||!d.item||!d.inspector)return fail('TMH19_FIELD_RECORD_INCOMPLETE',422);
 if(request.decision==='Approved'&&d.assessmentState!=='Assessed')
  return fail('TMH19_UNINSPECTED_CANNOT_BE_APPROVED',422);
 const serious=d.assessmentState==='Assessed'&&Number.isInteger(d.degree)&&d.degree>0;
 if(d.assessmentState==='Assessed'&&(!Number.isInteger(d.degree)||d.degree<0||d.degree>4))
   return fail('TMH19_DEGREE_REQUIRED',422);
 if(d.assessmentState==='Assessed'&&d.degree===0&&
    [d.extent,d.relevancy,d.urgency].some(x=>x!==null&&x!==undefined))
   return fail('TMH19_ZERO_DEFECT_CANNOT_CONTAIN_DERU',422);
 if(serious&&(![d.extent,d.relevancy].every(x=>Number.isInteger(x)&&x>=1&&x<=4)||
  !Number.isInteger(d.urgency)||d.urgency<0||d.urgency>3))
   return fail('TMH19_DERU_INCOMPLETE',422);
 const refs=Array.isArray(ins.evidence_ids)?ins.evidence_ids:[];
 if(refs.length>12||new Set(refs).size!==refs.length)return fail('TMH19_PHOTO_REFERENCE_INVALID',422);
 const {data:photos,error:photoError}=refs.length?
  await sb.from('evidence').select('id,sha256,status,content_type').eq('entity_id',entityId)
   .eq('asset_id',ins.asset_id).in('id',refs):{data:[],error:null};
 if(photoError||photos?.length!==refs.length||
    (photos||[]).some(x=>x.status!=='Stored'||!imageTypes.has(x.content_type)||
     !/^[a-f0-9]{64}$/.test(String(x.sha256||''))))
  return fail('TMH19_ORIGINAL_PHOTO_INTEGRITY_FAILED',409);
 if(request.decision==='Approved'&&(!photos||photos.length===0))
  return fail('TMH19_APPROVAL_REQUIRES_ORIGINAL_PHOTO',422);
 const evidenceDigest=await digest({captureId,assetId:ins.asset_id,
  payload:ins.payload,photos:(photos||[]).map(x=>[x.id,x.sha256]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))});
 const {data:record,error}=await sb.from('assetv_tmh19_inspection_reviews').insert({
   entity_id:entityId,capture_id:ins.id,asset_id:ins.asset_id,captured_by:ins.captured_by,
   reviewer_id:user.id,source_capture_updated_at:ins.updated_at,decision:request.decision,reviewer_note:request.reviewerNote.trim(),
   engineer_signoff_ref:request.decision==='Approved'?request.engineerSignoffRef.trim():null,
   original_photo_count:(photos||[]).length,evidence_digest:evidenceDigest
 }).select('id,capture_id,asset_id,decision,engineer_signoff_ref,original_photo_count,evidence_digest').single();
 if(error||!record)return fail(error?.code==='23505'?'TMH19_INSPECTION_ALREADY_REVIEWED':
    'TMH19_REVIEW_LEDGER_NOT_COMMISSIONED',error?.code==='23505'?409:503);
 await audit(entityId,user.id,'TMH19_INDEPENDENT_INSPECTION_'+request.decision.toUpperCase(),
   {captureId,reviewId:record.id,evidenceDigest,photos:record.original_photo_count},ins.asset_id);
 return json({item:record,sourceInspected:true,officialIndexPublished:false,
  notice:'Independent inspection review is not a VCI/VGI calculation or municipal contract acceptance.'},201);
}
