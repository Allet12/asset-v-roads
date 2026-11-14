
/** RiskGrid engineering lives inside Asset V Roads. No separate user-facing API or account.
 * Invoked ONLY after Asset V's own session authentication.
 */
import {scoreApprovedDraft} from './core/assessment.ts';
type Context={
 sb:any;json:(x:any,s?:number)=>Response;fail:(code:string,status?:number,detail?:any)=>Response;
 body:(req:Request)=>Promise<any>;audit:(e:string,u:string,event:string,details:any,a?:string)=>Promise<any>;
 assetById:(id:string,entityId:string)=>Promise<any>;
 validateDraft:(value:any)=>string|null;
};
export async function handleRoadEngineering(req:Request,p:string,user:any,entityId:string,c:Context):Promise<Response|null>{
 const {sb,json,fail,body,audit,assetById,validateDraft}=c;

 // Short-lived, single-use Asset V institutional identity assertion for the INTERNAL Field server.
 // The Field service validates audience, tenant, signature and replay nonce before creating its own
 // *internal storage* identity; users see only their Asset V Roads login.
 if(p==='/api/roads/field/session'&&req.method==='POST'){
   const secret=Deno.env.get('ASSETV_FIELD_SSO_SECRET')||'';
   const boundEntity=Deno.env.get('ASSETV_FIELD_ENTITY_ID')||'';
   if(secret.length<32||!boundEntity)return fail('FIELD_SSO_NOT_CONFIGURED',503);
   if(boundEntity!==entityId)return fail('FIELD_INSTITUTION_NOT_ENABLED',403);
   const allowed=['System Administrator','Administrator','Roads Engineer','Supervisor / Approver','Asset Manager','Field Verifier','Auditor','Read Only'];
   if(!allowed.includes(String(user.role)))return fail('FIELD_ROLE_FORBIDDEN',403);
   if(typeof user.id!=='string'||! /^[0-9a-f-]{36}$/i.test(user.id)||typeof user.email!=='string')return fail('FIELD_IDENTITY_INVALID',403);
   const enc=new TextEncoder();
   const b64=(data:Uint8Array)=>btoa(String.fromCharCode(...data)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
   const header=b64(enc.encode(JSON.stringify({alg:'HS256',typ:'JWT'})));
   const iat=Math.floor(Date.now()/1000);
   const nonce=b64(crypto.getRandomValues(new Uint8Array(24)));
   const claims={iss:'asset-v-api',aud:'asset-v-roads-field-v1',entityId,userId:user.id,
      email:user.email,name:String(user.display_name||user.displayName||user.email),
      role:user.role,iat,exp:iat+90,jti:nonce};
   const payload=b64(enc.encode(JSON.stringify(claims)));
   const material=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
   const signature=b64(new Uint8Array(await crypto.subtle.sign('HMAC',material,enc.encode(header+'.'+payload))));
   return json({assertion:header+'.'+payload+'.'+signature,expiresIn:90,scope:'field-session-exchange'});
 }

 if(p==='/api/roads/engineering/methodologies'&&req.method==='GET'){
   const {data,error}=await sb.from('assetv_road_methodologies')
     .select('id,index_type,version,status,spec_hash,engineer_signoff_ref,approved_at')
     .eq('entity_id',entityId).eq('status','Approved').order('approved_at',{ascending:false}).limit(30);
   if(error)return fail('ENGINEERING_METHODS_UNAVAILABLE',503);
   return json({items:data||[],ready:Boolean(data?.length),requireEngineerSignoff:!data?.length});
 }

 if(p==='/api/roads/field/inbox'&&req.method==='GET'){
   const assetId=new URL(req.url).searchParams.get('assetId');
   if(!assetId)return fail('ASSET_REQUIRED',400);
   const road=await assetById(assetId,entityId);
   if(!road||road.capture_profile!=='road-linear')return fail('ROAD_ASSET_NOT_FOUND',404);
   const {data,error}=await sb.from('assetv_road_field_inbox')
     .select('id,record_id,revision,field_assessor_id,assessor_id,event_type,raw_payload,receipt,ingestion_status,created_at')
     .eq('entity_id',entityId).eq('asset_id',road.id).order('created_at',{ascending:false}).limit(100);
   if(error)return fail('FIELD_INBOX_UNAVAILABLE',503);
   return json({items:data||[],official:false,source:'Asset V Roads native Field'});
 }
 if(p==='/api/roads/engineering/reviews'&&req.method==='GET'){
   const assetId=new URL(req.url).searchParams.get('assetId');
   if(!assetId)return fail('ASSET_REQUIRED');
   const asset=await assetById(assetId,entityId);if(!asset)return fail('ASSET_NOT_FOUND',404);
   const {data,error}=await sb.from('assetv_road_assessment_reviews').select('*')
     .eq('entity_id',entityId).eq('asset_id',asset.id).order('created_at',{ascending:false}).limit(100);
   if(error)return fail('ROAD_REVIEWS_UNAVAILABLE',503);
   return json({items:data||[]});
 }
 const preview=p==='/api/roads/engineering/preview'&&req.method==='POST';
 const match=p.match(/^\/api\/roads\/engineering\/([0-9a-f-]{36})\/decision$/i);
 if(!preview&&!(match&&req.method==='POST'))return null;
 const b=await body(req);
 const draftId=preview?b.draftId:match![1];
 if(typeof draftId!=='string'||!/^[0-9a-f-]{36}$/i.test(draftId))return fail('DRAFT_ID_REQUIRED');
 const {data:draft}=await sb.from('domain_captures').select('*').eq('id',draftId)
   .eq('entity_id',entityId).eq('capture_type','TMH9_VISUAL_DRAFT').maybeSingle();
 if(!draft)return fail('ROAD_DRAFT_NOT_FOUND',404);
 if(validateDraft(draft.payload))return fail('INVALID_STORED_ROAD_DRAFT',409);
 const asset=await assetById(draft.asset_id,entityId);if(!asset||asset.capture_profile!=='road-linear')return fail('ROAD_ASSET_REQUIRED',409);
 if(match){
   if(!['Roads Engineer','Supervisor / Approver','System Administrator'].includes(String(user.role)))return fail('ENGINEERING_REVIEW_FORBIDDEN',403);
   if(draft.captured_by===user.id)return fail('SELF_APPROVAL_BLOCKED',403);
   if(!['Approved','Rejected'].includes(String(b.decision)))return fail('INVALID_DECISION');
   if(typeof b.note!=='string'||b.note.trim().length<10||b.note.length>2000)return fail('REVIEW_NOTE_REQUIRED');
 }
 if(preview&&typeof b.methodologyId!=='string')return fail('METHODOLOGY_REQUIRED');
 let scored:any=null,method:any=null;
 if(preview||b.decision==='Approved'){
   if(typeof b.methodologyId!=='string')return fail('METHODOLOGY_REQUIRED');
   const m=await sb.from('assetv_road_methodologies').select('*').eq('id',b.methodologyId)
     .eq('entity_id',entityId).eq('status','Approved').maybeSingle();
   method=m.data;if(!method)return fail('METHODOLOGY_NOT_APPROVED',409);
   if(method.index_type!==(draft.payload.surface==='Paved'?'VCI':'VGI'))return fail('METHODOLOGY_SURFACE_MISMATCH',409);
   if(match){
     const ids:string[]=Array.isArray(draft.evidence_ids)?draft.evidence_ids:[];
     if(!ids.length||ids.length>12)return fail('ROAD_PHOTO_EVIDENCE_REQUIRED',409);
     const {data:evidence,error}=await sb.from('evidence').select('id,kind,content_type')
       .eq('entity_id',entityId).eq('asset_id',draft.asset_id).eq('status','Stored').in('id',ids);
     if(error||(evidence||[]).length!==ids.length||
       !(evidence||[]).some((x:any)=>String(x.content_type||'').toLowerCase().startsWith('image/')))
       return fail('ROAD_PHOTO_EVIDENCE_REQUIRED',409);
   }
   try{
     scored=await scoreApprovedDraft(draft.payload,{
       spec:method.spec,status:method.status,engineerSignoffId:method.engineer_signoff_ref,
       approvedAt:method.approved_at,specHash:method.spec_hash
     });
   }catch(e){return fail('ENGINEERING_VALIDATION_FAILED',409,{reason:String((e as Error)?.message||e).slice(0,280)})}
 }
 if(preview)return json({
   draftId:draft.id,methodologyId:method.id,indexType:method.index_type,
   value:scored.value,band:scored.band,trace:scored.trace,official:false,reviewRequired:true
 });
 const reviewed:any={
   entity_id:entityId,asset_id:draft.asset_id,draft_id:draft.id,
   reviewer_id:user.id,source_capture_updated_at:draft.updated_at,decision:b.decision,note:b.note.trim(),official:b.decision==='Approved'
 };
 if(scored)Object.assign(reviewed,{
   methodology_id:method.id,index_value:scored.value,condition_band:scored.band,
   spec_hash:method.spec_hash,index_trace:scored.trace
 });
 const {data:saved,error}=await sb.from('assetv_road_assessment_reviews').insert(reviewed).select('*').single();
 if(error)return fail(error.code==='23505'?'ROAD_DRAFT_ALREADY_REVIEWED':'ROAD_REVIEW_FAILED',error.code==='23505'?409:500);
 await audit(entityId,user.id,'ROAD_ENGINEERING_'+b.decision.toUpperCase(),{
   draftId:draft.id,reviewId:saved.id,official:saved.official,methodologyId:saved.methodology_id||null
 },draft.asset_id);
 return json({review:saved},201);
}
