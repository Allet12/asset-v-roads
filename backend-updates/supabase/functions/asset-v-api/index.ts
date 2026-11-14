import {prepareAmendment} from './amendment-contract.ts';
import {auditPack} from './audit-pack.ts';
import {evidenceDownloadTicket} from './evidence-download-ticket.ts';
import {handleRramsInbound,handleRramsUser} from './rrams-live-bridge.ts';
import {handleRramsRegister,registerEditError} from './rrams-register-feed.ts';
// asset-v-launch-backend-v15
import { createClient } from 'npm:@supabase/supabase-js@2.57.4';
import bcrypt from 'npm:bcryptjs@3.0.2';
import {VIEWER_PERMISSIONS,isViewerMutationDenied} from './viewer-role-policy.mjs';
import {handleRoadEngineering} from './road-routes.ts';
import {handleRoadMethodologyCommissioning} from './road-methodology-commissioning.ts';
import {handleTenderSnapshot} from './tender-snapshot.ts';
import {handleGeoramsFieldValidation} from './georams-validation-routes.ts';
import {handleMunicipalCommissioning} from './tender-municipal-commissioning.ts';
import {handleTmh19IndependentReview} from './tmh19-independent-review.ts';
import {handleMunicipalRegisterImports} from './municipal-register-import-routes.ts';
import {handleTmh18ObservationApply} from './tmh18-observation-apply.ts';
import {handleGisRevisionHandoff} from './tender-gis-handoff-routes.ts';
import {handleTenderAcceptance} from './tender-acceptance.ts';
import {handleTenderUatCases} from './tender-uat-routes.ts';
import {handleRoadTenderApprovals} from './tender-approval-routes.ts';
import {handleTmh18SourceLedger} from './tmh18-source-routes.ts';
import {handleTmh18NetApplication} from './tmh18-net-apply.ts';
import {handleTenderGisProposals} from './tender-gis-revision-routes.ts';
import {handleGisApply} from './tender-gis-apply-routes.ts';
import {CAPTURE_KINDS,validateFieldCapture} from './field-capture.ts';

// Road details are checked the same way when a road is created and when it is edited.
function roadMetadataError(meta:any,profile:string):string|null{
    if(typeof meta!=='object'||Array.isArray(meta)||!['Paved','Gravel',null,undefined].includes(meta.roadSurface))return 'INVALID_ROAD_SURFACE';
    if(meta.roadSurfaceSubtype!=null){
      const allowed=meta.roadSurface==='Gravel'?['Earth','Ashfield','Reflect','Lock']:
        meta.roadSurface==='Paved'?['Block Paved','Flex Pave','Concrete']:[];
      if(typeof meta.roadSurfaceSubtype!=='string'||!allowed.includes(meta.roadSurfaceSubtype))return 'INVALID_ROAD_SURFACE_SUBTYPE';
    }
    if(meta.ward!=null&&(typeof meta.ward!=='string'||meta.ward.length>100))return 'INVALID_ROAD_LOCATION';
    if(profile==='road-linear'&&
      (typeof meta.municipality!=='string'||!meta.municipality.trim()||meta.municipality.length>150||
       typeof meta.widthM!=='number'||!Number.isFinite(meta.widthM)||meta.widthM<=0||meta.widthM>100))
      return 'RRAMS_ROAD_MUNICIPALITY_AND_WIDTH_REQUIRED';
    if(meta.village!=null&&(typeof meta.village!=='string'||meta.village.length>100))
      return 'INVALID_ROAD_VILLAGE';
    if(meta.proclaimed!=null&&!['Unverified','Proclaimed','Unproclaimed'].includes(meta.proclaimed))
      return 'INVALID_ROAD_PROCLAMATION';
    if(meta.functionalClass!=null&&(typeof meta.functionalClass!=='string'||meta.functionalClass.length>12))
      return 'INVALID_ROAD_CLASSIFICATION';
    if(meta.geometry!=null&&(meta.geometry.type!=='LineString'||
      !Array.isArray(meta.geometry.coordinates)||meta.geometry.coordinates.length<2||
      meta.geometry.coordinates.length>5000||
      meta.geometry.coordinates.some((c:any)=>!Array.isArray(c)||c.length!==2||
        !c.every(Number.isFinite)||c[0]<-180||c[0]>180||c[1]<-90||c[1]>90)))
      return 'INVALID_ROAD_CENTRELINE';
    if((meta.startKm==null)!==(meta.endKm==null))return 'ROAD_CHAINAGE_BOUNDS_REQUIRED';
    if(meta.startKm!=null&&(!Number.isFinite(meta.startKm)||!Number.isFinite(meta.endKm)||
       meta.startKm<0||meta.endKm>1000||meta.endKm<=meta.startKm))return 'INVALID_ROAD_CHAINAGE';
    return null;
}
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
// Invitation links open this environment's own site (staging sets it; production uses the default).
const APP_ORIGIN = /^https:\/\/[a-z0-9.-]+$/.test(Deno.env.get('ASSET_V_APP_ORIGIN')||'') ? Deno.env.get('ASSET_V_APP_ORIGIN')! : 'https://asset-v-roads.com';
const ACTIVATE_URL = APP_ORIGIN + '/activate.html';
const BUCKET = 'asset-v-evidence';
// Only this verified inbox may perform the one-time first-administrator bootstrap.
const APPROVED_FIRST_ADMIN_EMAIL = 'assetvroads@gmail.com';
const sb = createClient(SUPABASE_URL, SERVICE_KEY, {auth:{persistSession:false,autoRefreshToken:false}});

const ROAD_DRAFT_ITEMS={"Paved":{"PAV_SURFACE_FAILURE":"de","PAV_SURFACE_FAILPATCH":"de","PAV_SURFACE_CRACK":"de","PAV_AGGR_LOSS":"de","PAV_BINDER_CONDITION":"de","PAV_BLEEDING":"de","PAV_SURF_DEFORM":"de","PAV_BLOCK_CRACK":"de","PAV_LONG_CRACK":"de","PAV_TRANSVERSE_CRACK":"de","PAV_CROCODILE_CRACK":"de","PAV_PUMPING":"de","PAV_RUTTING":"de","PAV_UNDULATION":"de","PAV_PATCHING":"de","PAV_POTHOLES":"de","PAV_FAILURES":"de","PAV_EDGE_BREAK":"de","PAV_EDGE_CRACKS":"de","PAV_EDGE_DROPOFF":"de","PAV_RIDING_QUAL_DEG":"rating","PAV_SKID_RESISTANCE_DEG":"rating","PAV_OPC":"rating"},"Gravel":{"GRV_GRAVEL_QUALITY":"rating","GRV_GRAVEL_QUANTITY":"rating","GRV_POTHOLES":"de","GRV_CORRUGATIONS":"de","GRV_RUTTING":"de","GRV_LOOSE_MATERIAL":"de","GRV_STONINESS_FIX":"de","GRV_STONINESS_LOOSE":"de","GRV_EROSION_LONG":"de","GRV_EROSION_TRANS":"de","GRV_RIDING_QUAL_DEG":"rating","GRV_TRAFFICABILITY_DEG":"rating","GRV_SAFETY_DEG":"rating","GRV_TRANSVERS_PROFILE":"rating","GRV_DRAINAGE_SIDE":"rating","GRV_OPC":"rating"}};
const ROAD_DRAFT_CHOICES={"Paved":{"GRADIENT":["F","M","S"],"SURFACE":["AC","AG","AS","AO","S1","S2","S3","S4","S5"],"TEXTURE":["Fine","Fine-medium","Medium","Medium-coarse","Coarse","Varying"],"VOIDS":["None","None-few","Few","Few-many","Many","Varying"],"AGGR_LOSS_ACT":["A","N"],"LONG_CRACK_TYPE":["L","S"],"RQUAL_PROB_HOLE":["Y","N"],"RQUAL_PROB_PATCH":["Y","N"],"RQUAL_PROB_UNDUL":["Y","N"],"RQUAL_PROB_UNEVEN":["Y","N"],"RQUAL_PROB_CORR":["Y","N"],"SKID_PROB_BLEED":["Y","N"],"SKID_PROB_POLISH":["Y","N"],"DRAINAGE_SURF":["Adequate","Inconsistent","Inadequate"],"DRAIN_PROB_RUT":["Y","N"],"DRAIN_PROB_SHOULD":["Y","N"],"DRAIN_PROB_ALIGN":["Y","N"],"DRAIN_PROB_SIDE":["Y","N"],"UNPAVED_SHOULDER":["N","S","I","U"],"UNPAVED__PROB_ERODED":["Y","N"],"UNPAVED__PROB_OGROWN":["Y","N"],"UNPAVED__PROB_INCLINED":["Y","N"],"UNPAVED__PROB_2HIGH":["Y","N"],"UNPAVED__PROB_2NARROW":["Y","N"],"OTHER_PROB_CROSSINGS":["Y","N"],"OTHER_PROB_TREES":["Y","N"],"OTHER_PROB_MOLES":["Y","N"],"OTHER_PROB_DAMAGE":["Y","N"]},"Gravel":{"GRADIENT":["F","M","S"],"MOISTURE":["W","M","D"],"GQUAL_OVERSIZE":["Y","N"],"GQUAL_CLAY":["Y","N"],"GQUAL_LOOSE":["Y","N"],"MAX_SIZE":["1","2","3","4"],"GRADING":["C","M","F"],"PLASTICITY":["L","M","H"],"EXPOSED_SUBGRADE":["N","I","F","C"],"SUBGRADE_QUALITY":["G","M","P"],"RQUAL_PROB_DFORM":["Y","N"],"RQUAL_PROB_HOLE":["Y","N"],"RQUAL_PROB_STONINESS":["Y","N"],"RQUAL_PROB_ROCKS":["Y","N"],"RQUAL_PROB_CORR":["Y","N"],"RQUAL_PROB_RUTS":["Y","N"],"RQUAL_PROB_EROSION":["Y","N"],"TRAFFIC_PROB_STEEP":["Y","N"],"TRAFFIC_PROB_ROCKY":["Y","N"],"TRAFFIC_PROB_VEGETATION":["Y","N"],"TRAFFIC_PROB_DRAINAGE":["Y","N"],"SAFETY_PROB_DUST":["Y","N"],"SAFETY_PROB_SLIP":["Y","N"],"SAFETY_PROB_SKID":["Y","N"],"SAFETY_PROB_DRAINAGE":["Y","N"],"PROFILE_PROB_WINDROWS":["Y","N"],"PROFILE_PROB_RUTTING":["Y","N"],"PROFILE_PROB_SHAPE":["Y","N"],"PROFILE_PROB_LEVEL":["Y","N"],"DRAIN_PROB_CULVERTS":["Y","N"],"DRAIN_PROB_SIDE":["Y","N"],"DRAIN_PROB_MITRE":["Y","N"],"DRAIN_PROB_LEVEL":["Y","N"],"OTHER_PROB_TREES":["Y","N"],"OTHER_PROB_MOLES":["Y","N"],"OTHER_PROB_DAMAGE":["Y","N"]}};
function validateUnifiedRoadDraft(d:any):string|null {
 if(!d||typeof d!=='object'||Array.isArray(d))return 'INVALID_DRAFT_PAYLOAD';
 if(Object.keys(d).some(k=>!['format','surface','observedAt','startKm','endKm','notes','ratings','attributes'].includes(k)))return 'UNSUPPORTED_DRAFT_FIELD';
 if(d.format!=='RISKGRID_TMH9_VISUAL_DRAFT_V1'||!['Paved','Gravel'].includes(d.surface))return 'INVALID_DRAFT_SURFACE';
 if(typeof d.observedAt!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d.observedAt)||Number.isNaN(Date.parse(d.observedAt))||new Date(d.observedAt).toISOString().slice(0,10)!==d.observedAt||d.observedAt>new Date().toISOString().slice(0,10))return 'INVALID_OBSERVED_DATE';
 if(typeof d.notes!=='string'||d.notes.trim().length<10||d.notes.length>2000)return 'NOTES_REQUIRED';
 const a=d.startKm,b=d.endKm;if((a==null)!==(b==null))return 'SEGMENT_BOUNDS_REQUIRED';
 if(a!=null&&(!Number.isFinite(a)||!Number.isFinite(b)||a<0||b<=a||b>1000))return 'INVALID_SEGMENT_BOUNDS';
 if(!Array.isArray(d.ratings)||d.ratings.length>40)return 'INVALID_RATINGS';
 const seen=new Set<string>();
 for(const r of d.ratings){
  if(!r||typeof r!=='object'||Object.keys(r).some(k=>!['code','degree','extent'].includes(k))||typeof r.code!=='string'||seen.has(r.code))return 'INVALID_RATING_ITEM';
  seen.add(r.code);const kind=ROAD_DRAFT_ITEMS[d.surface as 'Paved'|'Gravel'][r.code];if(!kind)return 'UNKNOWN_RATING_ITEM';
  if(!Number.isInteger(r.degree)||!Number.isInteger(r.extent)||r.degree<0||r.degree>5||r.extent<0||r.extent>5)return 'INVALID_DEGREE_EXTENT';
  if(kind==='de'&&!(r.degree===0?r.extent===0:r.extent>=1))return 'DEGREE_EXTENT_REQUIRED'; // 0/0 = looked for, not present
  if(kind==='rating'&&!(r.degree<=4&&r.extent===(r.degree===0?0:5)))return 'INVALID_RATING_CONVERSION';
 }
 if(!d.attributes||typeof d.attributes!=='object'||Array.isArray(d.attributes)||Object.keys(d.attributes).length>80)return 'INVALID_ATTRIBUTES';
 const dictionary=ROAD_DRAFT_CHOICES[d.surface as 'Paved'|'Gravel'];
 for(const [k,v] of Object.entries(d.attributes)){if(typeof v!=='string'||!dictionary[k]||!dictionary[k].includes(v))return 'INVALID_ATTRIBUTE_VALUE'}
 return null;
}

const cors = {
  'Access-Control-Allow-Origin':'*',
  'Access-Control-Allow-Headers':'authorization, content-type, x-client-info, apikey',
  'Access-Control-Allow-Methods':'GET,POST,PATCH,PUT,DELETE,OPTIONS',
  'Access-Control-Max-Age':'86400'
};
const json=(data:any,status=200,extra:Record<string,string>={})=>new Response(JSON.stringify(data),{status,headers:{...cors,'Content-Type':'application/json; charset=utf-8',...extra}});
const fail=(error:string,status=400,extra:any={})=>json({error,...extra},status);
const clean=(v:any)=>v===undefined?null:v;
function canonical(v:any):any{if(Array.isArray(v))return v.map(canonical);if(v&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]));return v}
async function sha(v:string|Uint8Array){const b=typeof v==='string'?new TextEncoder().encode(v):v;const d=await crypto.subtle.digest('SHA-256',b);return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,'0')).join('')}
async function body(req:Request){try{return await req.json()}catch{return {}}}
function bearer(req:Request){const h=req.headers.get('authorization')||'';return h.toLowerCase().startsWith('bearer ')?h.slice(7).trim():''}
async function auth(req:Request){const token=bearer(req);if(!token)return null;const tokenHash=await sha(token);const now=new Date().toISOString();const {data:s}=await sb.from('sessions').select('id,user_id,expires_at').eq('token_hash',tokenHash).gt('expires_at',now).maybeSingle();if(!s)return null;const {data:u}=await sb.from('users').select('*').eq('id',s.user_id).eq('active',true).maybeSingle();return u?{...u,session_id:s.id}:null}
async function audit(entityId:string,actorId:string|null,type:string,data:any={},assetId:string|null=null){const {data:last}=await sb.from('audit_events').select('event_hash').eq('entity_id',entityId).order('id',{ascending:false}).limit(1).maybeSingle();const prevHash=last?.event_hash||'';const occurredAt=new Date().toISOString();const eventHash=await sha(JSON.stringify(canonical({entityId,assetId,actorId,type,data,prevHash,occurredAt})));await sb.from('audit_events').insert({entity_id:entityId,asset_id:assetId,actor_id:actorId,event_type:type,data,prev_hash:prevHash,event_hash:eventHash,occurred_at:occurredAt});return eventHash}
async function refId(table:string,entityId:string,name?:string|null){if(!name)return null;const n=String(name).trim();const {data:old}=await sb.from(table).select('id').eq('entity_id',entityId).ilike('name',n).limit(1).maybeSingle();if(old?.id)return old.id;const {data,error}=await sb.from(table).insert({entity_id:entityId,name:n}).select('id').single();if(error)throw error;return data.id}
const ROAD_SCOPE_PROFILES = ['road-linear','civil-structure'] as const;
const inRoadScope=(profile:any)=>ROAD_SCOPE_PROFILES.includes(String(profile||'') as any);
const PROFILE_NATURE:Record<string,string>={'movable-general':'Movable','fleet-plant':'Movable','building-facility':'Immovable','road-linear':'Immovable','civil-structure':'Immovable','utility-network':'Immovable','land-parcel':'Immovable'};
function inferCaptureProfile(v:any){const s=String(v||'').toLowerCase();if(/\b(road|street|route|pavement|paved|gravel|chainage|carriageway|lane)\b/.test(s))return 'road-linear';if(/\b(bridge|culvert|retaining|gantry|tunnel|crossing|light mast|structure)\b/.test(s))return 'civil-structure';if(/\b(building|facility|office|depot|warehouse|works yard|clinic|school|hall|station)\b/.test(s))return 'building-facility';if(/\b(land|parcel|erf|stand|property)\b/.test(s))return 'land-parcel';if(/\b(water|sewer|pipeline|pipe|electrical|electricity|cable|network|reservoir|pump station|substation)\b/.test(s))return 'utility-network';if(/\b(vehicle|car|sedan|bakkie|truck|bus|trailer|grader|excavator|loader|tractor|plant|machinery|forklift)\b/.test(s))return 'fleet-plant';return 'movable-general'}
// RiskGrid RRAMS owns the road register when ASSET_V_REGISTER_OWNER is RRAMS; Asset V then keeps a read-only copy.
const registerOwnedByRrams=()=>Deno.env.get('ASSET_V_REGISTER_OWNER')==='RRAMS';
// Roles that may decide governed requests (transfers, disposals, impairments, depreciation). The maker never decides their own.
const APPROVER_ROLES=['System Administrator','Administrator','Supervisor / Approver'];
function normalizeAssetProfile(assetClass:any,captureProfile:any,assetNature:any){const profile=PROFILE_NATURE[String(captureProfile||'')]?String(captureProfile):inferCaptureProfile(assetClass);const nature=['Movable','Immovable'].includes(String(assetNature||''))?String(assetNature):PROFILE_NATURE[profile];return {captureProfile:profile,assetNature:nature}}
function normalizeIntegrationInput(b:any,old:any=null){
  const cfg:any={...(old?.config||{}),...(b?.config||{})};
  const authType=String(b?.authType??cfg.authType??'none').toLowerCase();
  if(!['none','bearer','api-key','basic'].includes(authType))throw new Error('INVALID_INTEGRATION_AUTH');
  cfg.authType=authType;
  if(b?.apiKeyHeader!==undefined)cfg.apiKeyHeader=String(b.apiKeyHeader||'x-api-key');
  if(b?.username!==undefined)cfg.username=String(b.username||'');
  const method=String(b?.method??cfg.method??'POST').toUpperCase();if(!['POST','PUT'].includes(method))throw new Error('INVALID_INTEGRATION_METHOD');cfg.method=method;
  const timeoutMs=Math.max(5000,Math.min(60000,Number(b?.timeoutMs??cfg.timeoutMs??30000)));cfg.timeoutMs=timeoutMs;
  const status=String(b?.status??old?.status??'Disconnected');if(!['Connected','Disconnected'].includes(status))throw new Error('INVALID_INTEGRATION_STATUS');
  const endpoint=String(b?.endpoint??old?.endpoint??'').trim();
  if(endpoint){let u:URL;try{u=new URL(endpoint)}catch{throw new Error('INVALID_INTEGRATION_ENDPOINT')}if(u.protocol!=='https:')throw new Error('HTTPS_ENDPOINT_REQUIRED')}
  const secretConfigured=!!cfg.secretName||!!b?.secret;
  if(status==='Connected'&&!endpoint)throw new Error('INTEGRATION_ENDPOINT_REQUIRED');
  if(status==='Connected'&&authType!=='none'&&!secretConfigured)throw new Error('INTEGRATION_SECRET_REQUIRED');
  if(status==='Connected'&&authType==='basic'&&!String(cfg.username||'').trim())throw new Error('INTEGRATION_USERNAME_REQUIRED');
  if(authType==='api-key'&&!/^[A-Za-z0-9-]{1,64}$/.test(String(cfg.apiKeyHeader||'x-api-key')))throw new Error('INVALID_API_KEY_HEADER');
  return {cfg,status,endpoint,secretConfigured};
}
async function assetClassId(entityId:string,name?:string|null,idValue?:string|null,captureProfile?:string|null,assetNature?:string|null){if(idValue){const {data}=await sb.from('asset_classes').select('id,name,asset_nature,capture_profile').eq('id',idValue).eq('entity_id',entityId).maybeSingle();if(!data)throw new Error('ASSET_CLASS_NOT_FOUND');return data}if(!name)return null;const n=String(name).trim();const wanted=normalizeAssetProfile(n,captureProfile,assetNature);const {data:old}=await sb.from('asset_classes').select('id,name,asset_nature,capture_profile').eq('entity_id',entityId).ilike('name',n).limit(1).maybeSingle();if(old?.id)return old;const {data,error}=await sb.from('asset_classes').insert({entity_id:entityId,name:n,asset_nature:wanted.assetNature,capture_profile:wanted.captureProfile}).select('id,name,asset_nature,capture_profile').single();if(error)throw error;return data}
async function ensureBucket(){const {data}=await sb.storage.getBucket(BUCKET);if(!data){const made=await sb.storage.createBucket(BUCKET,{public:false,fileSizeLimit:50*1024*1024});if(made.error)throw made.error}}
async function assetById(id:string,entityId:string){const {data}=await sb.from('assets').select('*').eq('id',id).eq('entity_id',entityId).in('capture_profile',[...ROAD_SCOPE_PROFILES]).maybeSingle();return data}
function id(){return crypto.randomUUID()}
function byteaBytes(v:any){const s=String(v||'');const h=s.startsWith('\\x')?s.slice(2):s;if(!h)return new Uint8Array();const out=new Uint8Array(Math.floor(h.length/2));for(let i=0;i<out.length;i++)out[i]=parseInt(h.slice(i*2,i*2+2),16)||0;return out}

async function triggerIntegrationWorker(deliveryId:string){
  try{
    const r=await fetch(`${SUPABASE_URL}/functions/v1/asset-v-integration-worker`,{method:'POST',headers:{Authorization:`Bearer ${SERVICE_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({deliveryId})});
    if(!r.ok)console.error('integration worker trigger failed',r.status);
  }catch(e){console.error('integration worker trigger failed',e instanceof Error?e.message:'unknown')}
}
function scheduleIntegrationDelivery(deliveryId:string){
  const job=triggerIntegrationWorker(deliveryId);
  try{EdgeRuntime.waitUntil(job)}catch{void job}
}

async function queueRiskGridCapture(entityId:string,connectionId:string,cap:any){
  const deliveryKey=`${cap.idempotency_key}:rrams`,requestPayload={action:cap.external_action||'assetv.capture',idempotencyKey:cap.idempotency_key,data:cap.payload||{}};
  let {data:d,error}=await sb.from('integration_deliveries').insert({entity_id:entityId,connection_id:connectionId,domain_capture_id:cap.id,destination:'RRAMS',idempotency_key:deliveryKey,request_payload:requestPayload,status:'Pending',next_attempt_at:new Date().toISOString()}).select('*').single();
  if(error?.code==='23505'){const old=await sb.from('integration_deliveries').select('*').eq('entity_id',entityId).eq('idempotency_key',deliveryKey).maybeSingle();d=old.data;error=old.error}
  if(error||!d)return null;
  if(d.status!=='Delivered'){await sb.from('domain_captures').update({status:'Queued',updated_at:new Date().toISOString()}).eq('id',cap.id);scheduleIntegrationDelivery(d.id)}
  return d;
}
async function queueStagedRiskGridCaptures(entityId:string,connectionId:string){
  const {data:captures}=await sb.from('domain_captures').select('*').eq('entity_id',entityId).ilike('external_system','RRAMS').eq('status','Staged').order('captured_at',{ascending:true}).limit(500);
  let queued=0;
  for(const cap of captures||[]){if(await queueRiskGridCapture(entityId,connectionId,cap))queued++}
  return queued;
}
async function stageLatestVerificationForRiskGrid(entityId:string,userId:string,a:any,link:any){
  const {data:v}=await sb.from('verifications').select('*').eq('entity_id',entityId).eq('asset_id',a.id).order('captured_at',{ascending:false}).limit(1).maybeSingle();
  if(!v)return null;
  const captureKey=`verification:${v.id}`;
  const payload={asset:{id:a.id,assetTag:a.asset_tag,name:a.name,assetNature:a.asset_nature,captureProfile:a.capture_profile,condition:v.condition||a.condition},external:{system:'RRAMS',type:link.external_type,id:link.external_id,metadata:link.metadata||{}},verification:{id:v.id,capturedAt:v.captured_at,confidence:Number(v.confidence_score||0),serialMatched:!!v.serial_matched,custodianConfirmed:!!v.custodian_confirmed,locationMatched:!!v.location_matched,condition:v.condition||a.condition,position:v.latitude!=null&&v.longitude!=null?{latitude:Number(v.latitude),longitude:Number(v.longitude),accuracyM:v.accuracy_m==null?null:Number(v.accuracy_m)}:null,evidenceIds:v.evidence_ids||[]},source:{application:'Asset V',verifierId:v.verifier_id||userId}};
  let {data:cap,error}=await sb.from('domain_captures').insert({entity_id:entityId,asset_id:a.id,capture_profile:a.capture_profile||'movable-general',capture_type:'asset.verification',schema_version:'1',external_system:'RRAMS',external_action:'assetv.capture',external_record_id:link.external_id,payload,source_context:{verificationId:v.id,linkId:link.id,recoveredAfterLink:true},evidence_ids:v.evidence_ids||[],status:'Staged',idempotency_key:captureKey,captured_by:v.verifier_id||userId,captured_at:v.captured_at||new Date().toISOString()}).select('*').single();
  if(error?.code==='23505'){const old=await sb.from('domain_captures').select('*').eq('entity_id',entityId).eq('idempotency_key',captureKey).maybeSingle();cap=old.data;error=old.error}
  if(error||!cap)return null;
  const {data:conn}=await sb.from('integration_connections').select('id').eq('entity_id',entityId).ilike('kind','RRAMS').eq('status','Connected').limit(1).maybeSingle();
  const delivery=conn?.id?await queueRiskGridCapture(entityId,conn.id,cap):null;
  return {captureId:cap.id,deliveryId:delivery?.id||null,status:delivery?'Queued':cap.status};
}

async function probeRiskGridConnection(conn:any){
  if(String(conn?.kind||'').toLowerCase()!=='rrams')throw new Error('INTEGRATION_IS_NOT_RRAMS');
  const endpoint=String(conn?.endpoint||'').trim();if(!endpoint)throw new Error('RRAMS_ENDPOINT_REQUIRED');
  let u:URL;try{u=new URL(endpoint)}catch{throw new Error('INVALID_RRAMS_ENDPOINT')}
  if(u.protocol!=='https:')throw new Error('HTTPS_ENDPOINT_REQUIRED');
  if(u.pathname==='/'||u.pathname==='')u.pathname='/api/integrations/asset-v';
  const cfg=conn?.config||{};if(String(cfg.authType||'bearer').toLowerCase()!=='bearer')throw new Error('RRAMS_REQUIRES_BEARER_AUTH');
  if(!cfg.secretName)throw new Error('RRAMS_SECRET_REQUIRED');
  const secret=await sb.rpc('asset_v_get_vault_secret',{p_name:String(cfg.secretName)});if(secret.error||!secret.data)throw new Error('RRAMS_SECRET_UNAVAILABLE');
  const res=await fetch(u.toString(),{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${String(secret.data)}`,'X-RRAMS-Integration':'asset-v-v1','User-Agent':'Asset-V-RRAMS-Bridge/1.0'},body:JSON.stringify({action:'integration.ping'}),signal:AbortSignal.timeout(Math.max(5000,Math.min(60000,Number(cfg.timeoutMs||30000))))});
  let payload:any=null;try{payload=(res.headers.get('content-type')||'').includes('json')?await res.json():await res.text()}catch{}
  if(!res.ok||!payload||typeof payload!=='object'||payload.ok!==true)throw new Error(String(payload?.error||payload?.message||`RRAMS probe returned HTTP ${res.status}`));
  return {status:res.status,payload};
}

Deno.serve(async(req:Request)=>{
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  const url=new URL(req.url);let p=url.pathname.replace(/^.*\/asset-v-api/,'')||'/';
  if(p==='/api/rrams/bridge/request'&&req.method==='POST')
    return await handleRramsInbound(req,sb,audit);
  if(p==='/api/rrams/bridge/register'&&req.method==='POST')
    return await handleRramsRegister(req,{sb,audit,assetClassId,normalizeAssetProfile});
  if(p==='/api/health')return json({ok:true,service:'asset-v-api',runtime:'supabase-edge'});
  if(p==='/api/auth/invited-user'&&req.method==='GET'){
    const html="<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"referrer\" content=\"no-referrer\"><title>Activate account — Asset V Roads</title>\n<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;background:radial-gradient(circle at top,#daf7ee,#f4faf9 60%);display:grid;place-items:center;padding:24px;color:#154248;font-family:system-ui,-apple-system,sans-serif}main{width:min(100%,450px);background:#fff;border-radius:23px;padding:36px;box-shadow:0 20px 70px #2345}h1{font-size:30px;letter-spacing:-.04em;line-height:1.12;margin:20px 0}p{font-size:14px;line-height:1.6;color:#627879}label{display:block;margin-top:18px;font-weight:650;font-size:13px}input{display:block;width:100%;height:52px;border:1px solid #bed4cf;border-radius:12px;padding:12px;font:inherit;margin-top:7px}button{display:block;margin-top:23px;width:100%;border:0;background:#009b97;border-radius:12px;padding:15px;color:#fff;font-weight:700;font-size:15px;cursor:pointer}button:disabled{opacity:.5}a{display:block;text-align:center;margin-top:22px;font-size:13px;color:#058481;text-decoration:none}#msg{margin-top:20px;color:#935b1a;font-size:13px;line-height:1.5}[hidden]{display:none!important}</style></head>\n<body><main><strong style=\"color:#008b88\">◆ Asset V Roads</strong>\n<section id=\"step1\"><h1>Activate your account</h1><p>Enter the email address your administrator invited. We'll send a secure verification link so you can set your password.</p><form id=\"request\"><label for=\"email\">Invited email address</label><input id=\"email\" type=\"email\" required autocomplete=\"email\" maxlength=\"254\"><button type=\"submit\" id=\"send\">Send verification email</button></form></section>\n<section id=\"step2\" hidden><h1>Create your password</h1><p>Your email address has been verified. Choose a password of at least 12 characters.</p><form id=\"activate\"><label for=\"pass\">Password</label><input id=\"pass\" type=\"password\" required minlength=\"12\" maxlength=\"128\" autocomplete=\"new-password\"><label for=\"confirm\">Confirm password</label><input id=\"confirm\" type=\"password\" required minlength=\"12\" autocomplete=\"new-password\"><button id=\"finish\" type=\"submit\">Activate my account</button></form></section>\n<div id=\"msg\" role=\"status\" aria-live=\"polite\"></div><a href=\""+APP_ORIGIN+"/\">Return to sign in</a></main>\n<script>(function(){'use strict';var API='"+SUPABASE_URL+"/functions/v1/asset-v-api';var tok=new URLSearchParams(location.hash.slice(1)).get('access_token')||'';if(location.hash)history.replaceState(null,'',location.pathname+location.search);if(tok){document.getElementById('step1').hidden=true;document.getElementById('step2').hidden=false;}var msg=document.getElementById('msg');function say(s){msg.textContent=s;}async function call(p,d){var r=await fetch(API+p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)});var data={};try{data=await r.json()}catch(e){}if(!r.ok)throw Error(data.error||'REQUEST_FAILED');return data;}\ndocument.getElementById('request').addEventListener('submit',async function(e){e.preventDefault();var b=document.getElementById('send');b.disabled=true;say('Requesting an email...');try{await call('/api/auth/request-user-invite',{email:document.getElementById('email').value.trim()});say('If this account is awaiting activation, a verification email has been requested. Check Inbox and Spam.');}catch(e){say('The email service is unavailable. Ask your administrator to resend your invitation.');}finally{b.disabled=false;}});\ndocument.getElementById('activate').addEventListener('submit',async function(e){e.preventDefault();var p=document.getElementById('pass').value;if(p!==document.getElementById('confirm').value){say('Passwords do not match.');return;}if(p.length<12||p.length>128){say('Password must have 12–128 characters.');return;}var b=document.getElementById('finish');b.disabled=true;say('Activating account...');try{var d=await call('/api/auth/activate-invited-user',{emailAccessToken:tok,password:p});if(!d.sessionToken)throw Error('NO_SESSION');localStorage.setItem('asset-v-session',d.sessionToken);tok='';location.replace('"+APP_ORIGIN+"/');}catch(e){say(e.message==='EMAIL_NOT_VERIFIED'?'Verification expired; request a new email.':e.message==='INVITATION_NOT_PENDING'?'Invitation no longer pending.':'Activation failed; request a new link or contact your administrator.');}finally{b.disabled=false;}});})();</script></body></html>";
    return new Response(html,{status:200,headers:{
      'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store, private',
      'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',
      'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src "+SUPABASE_URL+"; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
    }});
  }

  let gm=p.match(/^\/api\/gis\/imagery\/(\d+)\/(\d+)\/(\d+)\.jpg$/);
  if(gm&&req.method==='GET'){const z=Number(gm[1]),x=Number(gm[2]),y=Number(gm[3]);if(z<0||z>20)return fail('INVALID_TILE',400);try{const upstream=await fetch(`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`);if(!upstream.ok)return fail('IMAGERY_UNAVAILABLE',502);return new Response(upstream.body,{status:200,headers:{...cors,'Content-Type':upstream.headers.get('content-type')||'image/jpeg','Cache-Control':'public, max-age=86400, stale-while-revalidate=604800'}})}catch{return fail('IMAGERY_UNAVAILABLE',502)}}
  if(p==='/api/setup/status'){
    const [{count,error},{data:ctl}]=await Promise.all([sb.from('users').select('id',{count:'exact',head:true}),sb.from('system_bootstrap_control').select('used_at').eq('singleton',true).maybeSingle()]);
    if(error)return fail('DATABASE_UNAVAILABLE',503);
    return json({bootstrapped:(count||0)>0,ownerEmailVerificationRequired:(count||0)===0&&ctl?.used_at==null});
  }
  if(p==='/api/auth/bootstrap'&&req.method==='POST'){
    const b=await body(req);
    if(!b.entityName||!b.email||!b.displayName||!b.password||!b.ownerAccessToken)return fail('MISSING_FIELDS');
    if(String(b.password).length<12)return fail('PASSWORD_TOO_SHORT');
    // No deployment key is accepted from visitors. First owner must prove ownership of
    // the approved email with a Supabase Auth verified, short-lived access token.
    const normalizedEmail=String(b.email).trim().toLowerCase();
    const accessToken=String(b.ownerAccessToken);
    if(accessToken.length>4096||accessToken.length<30)return fail('OWNER_EMAIL_VERIFICATION_REQUIRED',403);
    const {data:verified,error:verificationError}=await sb.auth.getUser(accessToken);
    const owner=verified?.user;
    if(verificationError||!owner?.email_confirmed_at||String(owner.email||'').toLowerCase()!==normalizedEmail||normalizedEmail!==APPROVED_FIRST_ADMIN_EMAIL)return fail('OWNER_NOT_AUTHORIZED',403);
    const {data:ctl,error:controlError}=await sb.from('system_bootstrap_control').select('secret_hash,used_at').eq('singleton',true).maybeSingle();
    if(controlError||!ctl||ctl.used_at||!ctl.secret_hash)return fail('BOOTSTRAP_LOCKED',409);
    const password_hash=await bcrypt.hash(String(b.password),12);
    // Legacy RPC retains atomic one-time locking; its hash is provided internally by
    // the trusted service, never transmitted or required from the administrator.
    const {data:created,error}=await sb.rpc('asset_v_bootstrap_workspace',{p_secret_hash:ctl.secret_hash,p_entity_name:String(b.entityName),p_entity_type:String(b.entityType||'Municipality'),p_email:normalizedEmail,p_display_name:String(b.displayName),p_password_hash:password_hash});
    if(error){
      const msg=String(error.message||'');if(msg.includes('ALREADY_BOOTSTRAPPED'))return fail('ALREADY_BOOTSTRAPPED',409);if(msg.includes('BOOTSTRAP_LOCKED'))return fail('BOOTSTRAP_LOCKED',409);console.error('bootstrap',error);return fail('SETUP_FAILED',500)
    }
    const userId=created?.userId,entityId=created?.entityId;if(!userId||!entityId)return fail('SETUP_FAILED',500);
    await audit(entityId,userId,'WORKSPACE_BOOTSTRAPPED',{entityName:created.entityName,captureArchitecture:'cross-domain',ownerEmailVerified:true});
    const token=crypto.randomUUID()+crypto.randomUUID();await sb.from('sessions').insert({user_id:userId,token_hash:await sha(token),expires_at:new Date(Date.now()+12*3600e3).toISOString()});
    return json({ok:true,sessionToken:token,user:{id:userId,email:created.email,displayName:created.displayName,role:created.role,permissions:created.permissions}},201);
  }
  // A co-founder can create the SECOND workspace account only after the founder
  // invited this exact email and the recipient proved inbox ownership via Supabase Auth.
  if(p==='/api/auth/accept-cofounder'&&req.method==='POST'){
    const b=await body(req);
    const email=String(b.email||'').trim().toLowerCase(),tokenProof=String(b.emailAccessToken||'');
    const displayName=String(b.displayName||'').trim(),password=String(b.password||'');
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||displayName.length<2||displayName.length>120)return fail('COFOUNDER_INVALID_FIELDS',400);
    if(password.length<12||password.length>128)return fail('PASSWORD_TOO_SHORT',400);
    if(tokenProof.length<30||tokenProof.length>4096)return fail('COFOUNDER_EMAIL_NOT_VERIFIED',403);
    const {data:verified,error:verificationError}=await sb.auth.getUser(tokenProof);
    if(verificationError||!verified?.user?.email_confirmed_at||
      String(verified.user.email||'').trim().toLowerCase()!==email)return fail('COFOUNDER_EMAIL_NOT_VERIFIED',403);
    const passwordHash=await bcrypt.hash(password,12);
    const {data:joined,error:joinError}=await sb.rpc('asset_v_accept_cofounder_invite',{
      p_email:email,p_display_name:displayName,p_password_hash:passwordHash
    });
    if(joinError){
      if(/COFOUNDER_INVITE_NOT_FOUND/.test(joinError.message||''))return fail('COFOUNDER_INVITE_NOT_FOUND',403);
      if(/COFOUNDER_SECOND_SEAT_UNAVAILABLE/.test(joinError.message||''))return fail('COFOUNDER_SECOND_SEAT_UNAVAILABLE',409);
      if(/duplicate key|unique constraint|23505/i.test(joinError.message||'')||joinError.code==='23505')return fail('USER_EXISTS',409);
      console.error('cofounder accept',joinError.code||'UNEXPECTED');return fail('COFOUNDER_SETUP_FAILED',500);
    }
    await audit(joined.entityId,joined.userId,'COFOUNDER_ADMIN_ACTIVATED',{invitedRole:'Administrator',verifiedEmail:true});
    const sessionToken=crypto.randomUUID()+crypto.randomUUID();
    const {error:sessionError}=await sb.from('sessions').insert({user_id:joined.userId,token_hash:await sha(sessionToken),expires_at:new Date(Date.now()+12*3600e3).toISOString()});
    if(sessionError)return fail('SESSION_CREATE_FAILED',500);
    return json({ok:true,sessionToken,user:{id:joined.userId,email:joined.email,displayName,role:'Administrator'}},201);
  }
  // A pending user can request a new verification link without knowing an inaccessible temporary password.
  // Respond generically for unknown addresses; Supabase Auth applies its built-in OTP sending rate limits.
  if(p==='/api/auth/request-user-invite'&&req.method==='POST'){
    const b=await body(req),email=String(b.email||'').trim().toLowerCase();
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||email.length>254)return fail('INVALID_EMAIL',400);
    const {data:pending,error:lookupError}=await sb.from('users')
      .select('id,email').eq('active',true).eq('must_change_password',true).ilike('email',email).limit(1).maybeSingle();
    if(lookupError)return fail('INVITATION_LOOKUP_UNAVAILABLE',503);
    if(!pending)return json({ok:true});
    const {error:mailError}=await sb.auth.signInWithOtp({email:pending.email,options:{
      emailRedirectTo:ACTIVATE_URL,shouldCreateUser:true
    }});
    if(mailError){
      console.error('pending invitation mail',mailError.status||'PROVIDER_ERROR');
      return fail('INVITATION_EMAIL_UNAVAILABLE',503);
    }
    return json({ok:true});
  }
  // The access token is issued only after the recipient proves ownership of their inbox.
  // Password setup is permitted once, only for an active account still awaiting activation.
  if(p==='/api/auth/activate-invited-user'&&req.method==='POST'){
    const b=await body(req),proof=String(b.emailAccessToken||''),password=String(b.password||'');
    if(proof.length<30||proof.length>4096)return fail('EMAIL_NOT_VERIFIED',403);
    if(password.length<12||password.length>128)return fail('PASSWORD_TOO_SHORT',400);
    const {data:verified,error:verificationError}=await sb.auth.getUser(proof);
    const email=String(verified?.user?.email||'').trim().toLowerCase();
    if(verificationError||!verified?.user?.email_confirmed_at||!email)return fail('EMAIL_NOT_VERIFIED',403);
    const {data:pending,error:lookupError}=await sb.from('users').select('id,email,entity_id,display_name,role')
      .eq('active',true).eq('must_change_password',true).ilike('email',email).limit(2);
    if(lookupError)return fail('INVITATION_LOOKUP_UNAVAILABLE',503);
    if(!pending||pending.length!==1)return fail('INVITATION_NOT_PENDING',403);
    const invitee=pending[0],passwordHash=await bcrypt.hash(password,12);
    const {data:activated,error:updateError}=await sb.from('users').update({
      password_hash:passwordHash,must_change_password:false
    }).eq('id',invitee.id).eq('must_change_password',true).select('id').maybeSingle();
    if(updateError||!activated)return fail('INVITATION_ACTIVATION_FAILED',409);
    await audit(invitee.entity_id,invitee.id,'USER_INVITATION_ACTIVATED',{emailVerified:true});
    const sessionToken=crypto.randomUUID()+crypto.randomUUID();
    const {error:sessionError}=await sb.from('sessions').insert({
      user_id:invitee.id,token_hash:await sha(sessionToken),
      expires_at:new Date(Date.now()+12*3600e3).toISOString()
    });
    if(sessionError)return fail('SESSION_CREATE_FAILED',500);
    return json({ok:true,sessionToken,user:{
      id:invitee.id,email:invitee.email,displayName:invitee.display_name,role:invitee.role
    }},201);
  }
  if(p==='/api/auth/login'&&req.method==='POST'){
    const b=await body(req);const {data:u}=await sb.from('users').select('*').ilike('email',String(b.email||'')).eq('active',true).limit(1).maybeSingle();if(!u||!(await bcrypt.compare(String(b.password||''),u.password_hash)))return fail('INVALID_CREDENTIALS',401);const token=crypto.randomUUID()+crypto.randomUUID();await sb.from('sessions').insert({user_id:u.id,token_hash:await sha(token),expires_at:new Date(Date.now()+12*3600e3).toISOString()});return json({sessionToken:token,user:{id:u.id,email:u.email,displayName:u.display_name,role:u.role,permissions:u.permissions,mustChangePassword:u.must_change_password}});
  }
  const user=await auth(req);if(!user)return fail('UNAUTHENTICATED',401);
  const entityId=user.entity_id as string;
  const adminAllowed=['System Administrator','Administrator'].includes(user.role);
  // Enforce read-only access on the server before any business handlers execute.
  if(isViewerMutationDenied(user.role,req.method,p))return fail('VIEWER_READ_ONLY',403);
  const resendMatch=p.match(/^\/api\/admin\/users\/([0-9a-f-]{36})\/resend-invite$/);
  if(resendMatch&&req.method==='POST'){
    if(!['System Administrator','Administrator'].includes(user.role))return fail('FORBIDDEN',403);
    const {data:invitee,error:lookupError}=await sb.from('users').select('id,email,active,must_change_password')
      .eq('id',resendMatch[1]).eq('entity_id',entityId).maybeSingle();
    if(lookupError)return fail('INVITATION_LOOKUP_UNAVAILABLE',503);
    if(!invitee||!invitee.active||!invitee.must_change_password)return fail('INVITATION_NOT_PENDING',409);
    const {error:mailError}=await sb.auth.signInWithOtp({email:invitee.email,options:{
      emailRedirectTo:ACTIVATE_URL+'?invite=user',shouldCreateUser:true
    }});
    if(mailError){
      console.error('resend invitation mail',mailError.status||'PROVIDER_ERROR');
      return fail('INVITATION_EMAIL_UNAVAILABLE',503);
    }
    await audit(entityId,user.id,'USER_INVITATION_RESENT',{invitedUserId:invitee.id,email:invitee.email});
    return json({ok:true,emailSent:true});
  }
  // When RiskGrid RRAMS owns the road register, Asset V keeps a read-only copy: register imports, TMH 18
  // applications and GIS applications that write roads are refused here (single choke point).
  if(registerOwnedByRrams()&&req.method!=='GET'&&(p.startsWith('/api/roads/register-imports')||
    /^\/api\/roads\/tender\/tmh18\/sources\/[^/]+\/(apply-net|apply-observations)$/i.test(p)||
    /^\/api\/roads\/tender\/gis\/proposals\/[^/]+\/apply$/i.test(p)))return fail('REGISTER_OWNED_BY_RRAMS',409);
  const bridge=await handleRramsUser(req,p,user,entityId,sb,audit);if(bridge)return bridge;
  const engineering=await handleRoadEngineering(req,p,user,entityId,{sb,json,fail,body,audit,assetById,validateDraft:validateUnifiedRoadDraft});if(engineering)return engineering;
  const methodologyCommissioning=await handleRoadMethodologyCommissioning(req,p,user,entityId,{sb,json,fail,body,audit});if(methodologyCommissioning)return methodologyCommissioning;
  const tenderSnapshot=await handleTenderSnapshot(req,p,user,entityId,{sb,json,fail});if(tenderSnapshot)return tenderSnapshot;
  const georamsFieldQueue=await handleGeoramsFieldValidation(req,p,user,entityId,{sb,json,fail});if(georamsFieldQueue)return georamsFieldQueue;
  const municipalCheck=await handleMunicipalCommissioning(req,p,user,entityId,{sb,json,fail});if(municipalCheck)return municipalCheck;
  const municipalRegisterImport=await handleMunicipalRegisterImports(req,p,user,entityId,{sb,json,fail,body,audit});if(municipalRegisterImport)return municipalRegisterImport;
  const tmh19Review=await handleTmh19IndependentReview(req,p,user,entityId,{sb,json,fail,body,audit});if(tmh19Review)return tmh19Review;
  const tenderAcceptance=await handleTenderAcceptance(req,p,user,entityId,{sb,json,fail});if(tenderAcceptance)return tenderAcceptance;
  const tenderUat=await handleTenderUatCases(req,p,user,entityId,{sb,json,fail,body,audit});if(tenderUat)return tenderUat;
  const tenderApprovals=await handleRoadTenderApprovals(req,p,user,entityId,{sb,json,fail,body,audit,assetById});if(tenderApprovals)return tenderApprovals;
  const tmh18Ledger=await handleTmh18SourceLedger(req,p,user,entityId,{sb,json,fail,body,audit});if(tmh18Ledger)return tmh18Ledger;
  const tmh18Apply=await handleTmh18NetApplication(req,p,user,entityId,{sb,json,fail,body,audit});if(tmh18Apply)return tmh18Apply;
  const tmh18Extended=await handleTmh18ObservationApply(req,p,user,entityId,{sb,json,fail,body,audit});if(tmh18Extended)return tmh18Extended;
  const gisRevisions=await handleTenderGisProposals(req,p,user,entityId,{sb,json,fail,body,audit});if(gisRevisions)return gisRevisions;
  const gisHandoff=await handleGisRevisionHandoff(req,p,user,entityId,{sb,json,fail,body,audit});if(gisHandoff)return gisHandoff;
  const gisApply=await handleGisApply(req,p,user,entityId,{sb,json,fail,body,audit});if(gisApply)return gisApply;
  if(p==='/api/gis/status'&&req.method==='GET'){const {data,error}=await sb.rpc('asset_v_gis_status');if(error)return fail('GIS_STATUS_UNAVAILABLE',500);return json(data||{})}
  if(p==='/api/gis/search'&&req.method==='GET'){const q=url.searchParams.get('q')||'';const {data,error}=await sb.rpc('asset_v_gis_search',{p_q:q});if(error)return fail('GIS_SEARCH_UNAVAILABLE',500);return json({items:data||[]})}
  if(p==='/api/gis/labels'&&req.method==='GET'){const west=Number(url.searchParams.get('west')),south=Number(url.searchParams.get('south')),east=Number(url.searchParams.get('east')),north=Number(url.searchParams.get('north')),zoom=Number(url.searchParams.get('zoom')||5);if(![west,south,east,north,zoom].every(Number.isFinite))return fail('INVALID_BOUNDS',400);const {data,error}=await sb.rpc('asset_v_gis_labels',{p_west:west,p_south:south,p_east:east,p_north:north,p_zoom:zoom});if(error)return fail('GIS_LABELS_UNAVAILABLE',500);return json({items:data||[]})}
  if(p==='/api/gis/admin-area'&&req.method==='GET'){const lat=Number(url.searchParams.get('lat')),lon=Number(url.searchParams.get('lon'));if(!Number.isFinite(lat)||!Number.isFinite(lon))return fail('INVALID_COORDINATE',400);const {data,error}=await sb.rpc('asset_v_gis_admin_area',{p_lat:lat,p_lon:lon});if(error)return fail('GIS_ADMIN_UNAVAILABLE',500);return json({items:data||[]})}
  gm=p.match(/^\/api\/gis\/tiles\/(\d+)\/(\d+)\/(\d+)\.mvt$/);
  if(gm&&req.method==='GET'){const z=Number(gm[1]),x=Number(gm[2]),y=Number(gm[3]);if(z<3||z>18)return fail('INVALID_TILE',400);const {data,error}=await sb.rpc('asset_v_gis_tile',{p_z:z,p_x:x,p_y:y,p_entity_id:entityId});if(error)return fail('GIS_TILE_UNAVAILABLE',500);return new Response(byteaBytes(data),{status:200,headers:{...cors,'Content-Type':'application/vnd.mapbox-vector-tile','Cache-Control':'private, max-age=300'}})}
  // Form D 1(b): the signed-in user's dashboard layout. Widget ids are validated here; the page decides what each shows.
  if(p==='/api/me/preferences'&&req.method==='GET'){
    const {data,error}=await sb.from('assetv_user_preferences').select('dashboard,updated_at').eq('user_id',user.id).maybeSingle();
    if(error)return fail('PREFERENCES_UNAVAILABLE',503);
    return json({dashboard:data?.dashboard||null,updatedAt:data?.updated_at||null});
  }
  if(p==='/api/me/preferences'&&req.method==='PUT'){
    const b=await body(req),w=b?.dashboard?.widgets;
    if(!Array.isArray(w)||w.length>30||w.some((x:any)=>!x||typeof x!=='object'||!/^[a-z][a-z0-9-]{1,39}$/.test(String(x.id))||typeof x.visible!=='boolean'||Object.keys(x).some(k=>!['id','visible'].includes(k)))||
       new Set(w.map((x:any)=>x.id)).size!==w.length)return fail('INVALID_DASHBOARD_LAYOUT',422);
    const dashboard={widgets:w.map((x:any)=>({id:x.id,visible:x.visible}))};
    const {error}=await sb.from('assetv_user_preferences').upsert({user_id:user.id,entity_id:entityId,dashboard,updated_at:new Date().toISOString()},{onConflict:'user_id'});
    if(error)return fail('PREFERENCES_UNAVAILABLE',503);
    return json({dashboard});
  }
  if(p==='/api/auth/me')return json({user:{id:user.id,email:user.email,displayName:user.display_name,role:user.role,permissions:user.permissions,mustChangePassword:user.must_change_password}});
  if(p==='/api/auth/logout'&&req.method==='POST'){await sb.from('sessions').delete().eq('id',user.session_id);return json({ok:true})}
  // Explicit user-triggered RRAMS transfer. Never publish a database dump or return passwords.
  // Fail closed when a page would be truncated, leaving the original records untouched.
  if(p==='/api/rrams/transfer'&&req.method==='GET'){
    if(!['System Administrator','Administrator','Asset Manager'].includes(String(user.role)))
      return fail('FORBIDDEN',403);
    const PAGE=500,MAX=10000;
    async function allRows(table:string,fields:string,roadOnly=false){
      const result:any[]=[];
      for(let offset=0;offset<=MAX;offset+=PAGE){
        let query=sb.from(table).select(fields).eq('entity_id',entityId).order('id',{ascending:true}).range(offset,offset+PAGE-1);
        if(roadOnly)query=query.in('capture_profile',[...ROAD_SCOPE_PROFILES]);
        const {data,error}=await query;if(error)throw Error('TRANSFER_QUERY_FAILED:'+table);
        if(offset===MAX&&data?.length)throw Error('TRANSFER_TOO_LARGE:'+table);
        result.push(...(data||[]));
        if((data||[]).length<PAGE)return result;
      }
      throw Error('TRANSFER_TOO_LARGE:'+table);
    }
    try{
      const [roads,captures,evidence]=await Promise.all([
        allRows('assets','id,asset_tag,name,serial_number,capture_profile,domain_metadata,condition,revision,verification_status,created_at,updated_at',true),
        allRows('domain_captures','id,asset_id,capture_profile,capture_type,schema_version,payload,evidence_ids,source_context,captured_by,captured_at,status,idempotency_key',true),
        allRows('evidence','id,asset_id,original_filename,content_type,size_bytes,sha256,status,created_at',false)
      ]);
      const roadIds=new Set(roads.map((r:any)=>r.id));
      const filtered=captures.filter((c:any)=>roadIds.has(c.asset_id));
      const relevantEvidenceIds=new Set(filtered.flatMap((c:any)=>Array.isArray(c.evidence_ids)?c.evidence_ids:[]));
      const evidences=evidence.filter((e:any)=>roadIds.has(e.asset_id)&&relevantEvidenceIds.has(e.id)&&e.status==='Stored')
        .map((e:any)=>({id:e.id,assetId:e.asset_id,fileName:e.original_filename,mimeType:e.content_type,
                            sizeBytes:e.size_bytes,sha256:e.sha256,originalRetainedIn:'Asset V Roads',binaryIncluded:false}));
      const records={
        roads:roads.map((r:any)=>({sourceId:r.id,roadId:r.asset_tag,name:r.name,profile:r.capture_profile,
          roadReference:r.serial_number,meta:r.domain_metadata||{},recordedCondition:r.condition,
          verificationStatus:r.verification_status,revision:r.revision,updatedAt:r.updated_at||r.created_at})),
        captures:filtered.map((c:any)=>({sourceId:c.id,roadSourceId:c.asset_id,kind:c.capture_type,
          schemaVersion:c.schema_version,payload:c.payload||{},evidenceIds:c.evidence_ids||[],
          sourceContext:c.source_context||{},capturedById:c.captured_by,capturedAt:c.captured_at,
          status:c.status,idempotencyKey:c.idempotency_key})),
        evidence:evidences
      };
      const {data:entity}=await sb.from('entities').select('name').eq('id',entityId).maybeSingle();
      // Stable fingerprint of source records (unlike the per-export timestamped envelope).
      const recordsSha256=await sha(JSON.stringify(canonical(records)));
      const manifest={format:'ASSETV_RRAMS_TRANSFER_V1',schemaVersion:1,recordsSha256,exportedAt:new Date().toISOString(),
        issuer:'Asset V Roads',sourceEntityId:entityId,sourceEntityName:entity?.name||null,
        requestedByUserId:user.id,counts:{roads:records.roads.length,captures:records.captures.length,evidence:records.evidence.length},
        originalMediaIncluded:false,engineeringApproved:false};
      const recordHash=await sha(JSON.stringify(canonical({manifest,records})));
      await audit(entityId,user.id,'RRAMS_MANUAL_TRANSFER_EXPORTED',{recordHash,counts:manifest.counts});
      return json({manifest,records,recordHash},200, {'Cache-Control':'private, no-store','Content-Disposition':'attachment; filename="assetv-to-rrams.json"'});
    }catch(error){
      console.error('Road transfer export failed',String(error).slice(0,120));
      return fail(String(error).includes('TRANSFER_TOO_LARGE')?'TRANSFER_EXCEEDS_SAFE_LIMIT':'RRAMS_EXPORT_UNAVAILABLE',
        String(error).includes('TRANSFER_TOO_LARGE')?413:503);
    }
  }

  // Governed TMH 9 field assignments. Assignments are scheduling records,
  // not inspection results, engineering approval, or changes to the road register.
  if(p==='/api/road-field-assignments'&&req.method==='GET'){
    const manager=['System Administrator','Administrator','Asset Manager'].includes(String(user.role));
    const fieldRole=['Field Verifier','Supervisor / Approver'].includes(String(user.role));
    if(!manager&&!fieldRole)return fail('FORBIDDEN',403);
    const limit=Math.min(Math.max(Number(url.searchParams.get('limit')||50),1),100);
    const offset=Math.max(0,Number(url.searchParams.get('offset')||0));
    const status=url.searchParams.get('status')||'';
    if(status&&!['Assigned','In Progress','Submitted','Returned','Cancelled'].includes(status))return fail('INVALID_ASSIGNMENT_STATUS',400);
    let q=sb.from('road_field_assignments').select('id,asset_id,assignee_id,assigned_by,status,due_at,notes,created_at,updated_at',{count:'exact'}).eq('entity_id',entityId);
    if(!manager||url.searchParams.get('mine')==='1')q=q.eq('assignee_id',user.id);
    if(status)q=q.eq('status',status);
    const {data:records,count,error}=await q.order('created_at',{ascending:false}).range(offset,offset+limit-1);
    if(error)return fail('ASSIGNMENTS_UNAVAILABLE',503);
    const assetIds=[...new Set((records||[]).map((r:any)=>r.asset_id))];
    const userIds=[...new Set((records||[]).map((r:any)=>r.assignee_id))];
    const [{data:assets},{data:people}]=await Promise.all([
      assetIds.length?sb.from('assets').select('id,asset_tag,name').eq('entity_id',entityId).in('id',assetIds):Promise.resolve({data:[]}),
      userIds.length?sb.from('users').select('id,display_name,role').eq('entity_id',entityId).in('id',userIds):Promise.resolve({data:[]})
    ]);
    const roads=new Map((assets||[]).map((a:any)=>[a.id,a]));
    const staff=new Map((people||[]).map((u:any)=>[u.id,u]));
    return json({items:(records||[]).map((r:any)=>({
      ...r,roadTag:roads.get(r.asset_id)?.asset_tag||null,
      roadName:roads.get(r.asset_id)?.name||null,
      assigneeName:staff.get(r.assignee_id)?.display_name||null
    })),total:count??0,limit,offset});
  }
  if(p==='/api/road-field-assignments'&&req.method==='POST'){
    if(!['System Administrator','Administrator'].includes(String(user.role)))return fail('FORBIDDEN',403);
    const b=await body(req);
    const isUuid=(v:any)=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
    if(!isUuid(b.assetId)||!isUuid(b.assigneeId))return fail('INVALID_ASSIGNMENT_TARGET',400);
    const road=await assetById(b.assetId,entityId);
    if(!road||road.capture_profile!=='road-linear')return fail('ROAD_ASSET_REQUIRED',422);
    const {data:assignee}=await sb.from('users').select('id,role,active').eq('id',b.assigneeId).eq('entity_id',entityId).eq('active',true).maybeSingle();
    if(!assignee||!['Field Verifier','Asset Manager'].includes(assignee.role))return fail('ASSIGNEE_UNAVAILABLE',404);
    const due=b.dueAt==null||b.dueAt===''?null:String(b.dueAt);
    if(due&&!/^\d{4}-\d{2}-\d{2}$/.test(due))return fail('INVALID_DUE_DATE',400);
    const notes=String(b.notes||'').trim();
    if(notes.length>500)return fail('ASSIGNMENT_NOTES_TOO_LONG',400);
    // One open assignment per road. Checked here as well as by the partial unique index,
    // so a missing index can never allow duplicate field work on the same road.
    const {data:open,error:openError}=await sb.from('road_field_assignments').select('id')
      .eq('entity_id',entityId).eq('asset_id',road.id).in('status',['Assigned','In Progress','Submitted','Returned']).limit(1);
    if(openError)return fail('ASSIGNMENTS_UNAVAILABLE',503);
    if((open||[]).length)return fail('ROAD_ALREADY_ASSIGNED',409);
    const {data:record,error}=await sb.from('road_field_assignments').insert({
      entity_id:entityId,asset_id:road.id,assignee_id:assignee.id,assigned_by:user.id,
      status:'Assigned',due_at:due,notes:notes||null
    }).select('*').single();
    if(error){if(error.code==='23505')return fail('ROAD_ALREADY_ASSIGNED',409);return fail('ASSIGNMENT_SAVE_FAILED',503)}
    await audit(entityId,user.id,'ROAD_FIELD_ASSIGNED',{assigneeId:assignee.id,dueAt:due},road.id);
    return json({assignment:record},201);
  }
  const fieldAssignmentPath=p.match(/^\/api\/road-field-assignments\/([0-9a-f-]{36})$/i);
  if(fieldAssignmentPath&&req.method==='PATCH'){
    const isManager=['System Administrator','Administrator'].includes(String(user.role));
    const {data:current,error:lookupError}=await sb.from('road_field_assignments').select('*')
      .eq('id',fieldAssignmentPath[1]).eq('entity_id',entityId).maybeSingle();
    if(lookupError)return fail('ASSIGNMENTS_UNAVAILABLE',503);
    if(!current)return fail('ASSIGNMENT_NOT_FOUND',404);
    if(!isManager&&current.assignee_id!==user.id)return fail('FORBIDDEN',403);
    const b=await body(req),next=String(b.status||'');
    const permitted=isManager
      ?{Assigned:['Cancelled'], 'In Progress':['Cancelled','Returned'],Submitted:['Returned','Cancelled'],Returned:['Cancelled']}[current.status]||[]
      :{Assigned:['In Progress'],'In Progress':['Submitted'],Returned:['In Progress']}[current.status]||[];
    if(!permitted.includes(next))return fail('INVALID_ASSIGNMENT_TRANSITION',409);
    if(next==='Submitted'){
      const {data:drafts,error:draftError}=await sb.from('domain_captures')
        .select('id,evidence_ids').eq('entity_id',entityId).eq('asset_id',current.asset_id)
        .eq('captured_by',user.id).eq('capture_type','TMH9_VISUAL_DRAFT')
        .order('captured_at',{ascending:false}).limit(25);
      if(draftError)return fail('ASSESSMENT_LOOKUP_FAILED',503);
      if(!(drafts||[]).some((d:any)=>Array.isArray(d.evidence_ids)&&d.evidence_ids.length))
        return fail('PHOTO_EVIDENCED_TMH9_DRAFT_REQUIRED',422);
    }
    const {data:updated,error:updateError}=await sb.from('road_field_assignments')
      .update({status:next,updated_at:new Date().toISOString()})
      .eq('id',current.id).eq('entity_id',entityId).eq('status',current.status)
      .select('*').maybeSingle();
    if(updateError||!updated)return fail('ASSIGNMENT_CONFLICT',409);
    await audit(entityId,user.id,'ROAD_FIELD_ASSIGNMENT_STATUS',{from:current.status,to:next,assigneeId:current.assignee_id},current.asset_id);
    return json({assignment:updated});
  }
  if(p==='/api/mobile/capabilities'&&req.method==='GET'){
    const {data,error}=await sb.rpc('assetv_mobile_review_guard_status_v1');
    return json({evidenceDownloadTickets:true,tmh9Amendments:true,integrationProbeOnly:true,reviewSourceGuards:!error&&data===true,transactionalApprovals:!error&&data===true});
  }
  if(p==='/api/app'){
    const [{data:e},{data:settings},{count:assets},{count:verified},{count:exceptions},{count:approvals},{count:tmh9Drafts},{count:gpsObservations},{count:storedPhotos}]=await Promise.all([
      sb.from('entities').select('*').eq('id',entityId).single(),sb.from('admin_settings').select('verification').eq('entity_id',entityId).maybeSingle(),sb.from('assets').select('id',{count:'exact',head:true}).eq('entity_id',entityId).in('capture_profile',[...ROAD_SCOPE_PROFILES]),sb.from('assets').select('id',{count:'exact',head:true}).eq('entity_id',entityId).in('capture_profile',[...ROAD_SCOPE_PROFILES]).eq('verification_status','Verified'),sb.from('exceptions').select('id',{count:'exact',head:true}).eq('entity_id',entityId).neq('status','Resolved'),sb.from('approvals').select('id',{count:'exact',head:true}).eq('entity_id',entityId).eq('status','Pending'),
      sb.from('domain_captures').select('id',{count:'exact',head:true}).eq('entity_id',entityId).eq('capture_profile','road-linear').eq('capture_type','TMH9_VISUAL_DRAFT'),
      sb.from('verifications').select('id',{count:'exact',head:true}).eq('entity_id',entityId).not('latitude','is',null).not('longitude','is',null),
      sb.from('evidence').select('id',{count:'exact',head:true}).eq('entity_id',entityId).eq('status','Stored').ilike('content_type','image/%')]);
    return json({entity:e,verificationPolicy:settings?.verification||{offlineAllowed:true,gpsAccuracyMaxM:50,evidenceRequired:true},counts:{assets:assets||0,verified:verified||0},fieldProgress:{tmh9Drafts:tmh9Drafts??null,gpsObservations:gpsObservations??null,storedPhotos:storedPhotos??null},openExceptions:exceptions||0,pendingApprovals:approvals||0});
  }
  if(p==='/api/assets'&&req.method==='GET'){
    const limit=Math.min(Math.max(Number(url.searchParams.get('limit')||200),1),1000),offset=Math.max(Number(url.searchParams.get('offset')||0),0);
    const search=(url.searchParams.get('q')||'').trim(),profile=(url.searchParams.get('profile')||'').trim();
    const municipality=(url.searchParams.get('municipality')||'').trim(),ward=(url.searchParams.get('ward')||'').trim(),surface=(url.searchParams.get('surface')||'').trim();
    // Only a restricted literal search alphabet reaches PostgREST OR syntax.
    // Scope and profile filtering are always enforced server-side.
    const safeTerm=(value:string)=>!value||(/^[\w .\/-]{1,80}$/.test(value)&&!/[%,()]/.test(value));
    if((search&&search.length<2)||![search,municipality,ward].every(safeTerm)||
      (profile&&!ROAD_SCOPE_PROFILES.includes(profile as typeof ROAD_SCOPE_PROFILES[number]))||(surface&&!['Paved','Gravel'].includes(surface)))return fail('INVALID_ROAD_SEARCH',400);
    let listing=sb.from('assets').select('*,asset_classes(name,asset_nature,capture_profile),departments(name),locations(name)',{count:'exact'}).eq('entity_id',entityId).in('capture_profile',profile?[profile]:[...ROAD_SCOPE_PROFILES]);
    if(search){
      const q='%'+search+'%';
      listing=listing.or('asset_tag.ilike.'+q+',name.ilike.'+q+',serial_number.ilike.'+q+
        ',domain_metadata->>village.ilike.'+q+',domain_metadata->>ward.ilike.'+q+
        ',domain_metadata->>municipality.ilike.'+q+',domain_metadata->>legacyRoadId.ilike.'+q);
    }
    if(municipality)listing=listing.ilike('domain_metadata->>municipality',municipality);
    if(ward)listing=listing.eq('domain_metadata->>ward',ward);
    if(surface)listing=listing.eq('domain_metadata->>roadSurface',surface);
    const {data:rows,error,count}=await listing.order('asset_tag').order('id').range(offset,offset+limit-1);
    if(error){console.error('authorised road search failed',error.code);return fail('ASSETS_UNAVAILABLE',500)}
    const ids=(rows||[]).map((x:any)=>x.id);const latest=new Map<string,any>();if(ids.length){const {data:vs}=await sb.from('verifications').select('asset_id,latitude,longitude,accuracy_m,captured_at').eq('entity_id',entityId).in('asset_id',ids).not('latitude','is',null).order('captured_at',{ascending:false});for(const v of vs||[])if(!latest.has(v.asset_id))latest.set(v.asset_id,v)}
    return json({items:(rows||[]).map((a:any)=>({...a,asset_class_name:a.asset_classes?.name||null,class_asset_nature:a.asset_classes?.asset_nature||null,class_capture_profile:a.asset_classes?.capture_profile||null,department_name:a.departments?.name||null,current_location_name:a.locations?.name||null,last_latitude:latest.get(a.id)?.latitude??null,last_longitude:latest.get(a.id)?.longitude??null,last_accuracy_m:latest.get(a.id)?.accuracy_m??null})),total:count||0,limit,offset});
  }
  if(p==='/api/assets'&&req.method==='POST'){
    const b=await body(req);if(!b.assetTag||!b.name)return fail('ASSET_TAG_AND_NAME_REQUIRED');const requested=normalizeAssetProfile(b.assetClass||b.name,b.captureProfile,b.assetNature);if(!inRoadScope(requested.captureProfile))return fail('ROAD_INFRASTRUCTURE_ONLY',422);
    const meta=b.domainMetadata||{};
    const metaError=roadMetadataError(meta,requested.captureProfile);if(metaError)return fail(metaError,422);
    try{const cls=await assetClassId(entityId,b.assetClass,b.assetClassId,b.captureProfile,b.assetNature);const prof=normalizeAssetProfile(b.assetClass||cls?.name,b.captureProfile||cls?.capture_profile,b.assetNature||cls?.asset_nature);if(!inRoadScope(prof.captureProfile))return fail('ROAD_INFRASTRUCTURE_ONLY',422);const asset_class_id=cls?.id||null;const department_id=b.departmentId||await refId('departments',entityId,b.department);const location_id=b.locationId||await refId('locations',entityId,b.location);const {data:a,error}=await sb.from('assets').insert({entity_id:entityId,asset_tag:b.assetTag,name:b.name,serial_number:clean(b.serialNumber),asset_class_id,department_id,location_id,current_custodian_name:clean(b.custodian),condition:b.condition||'Unknown',asset_nature:prof.assetNature,capture_profile:prof.captureProfile,parent_asset_id:clean(b.parentAssetId),domain_metadata:b.domainMetadata||{},acquisition_cost:Number(b.acquisitionCost||0),carrying_value:Number(b.carryingValue??b.acquisitionCost??0),acquisition_date:clean(b.acquisitionDate),useful_life_months:b.usefulLifeMonths?Number(b.usefulLifeMonths):null,residual_value:Number(b.residualValue||0)}).select('*').single();if(error){if(error.code==='23505')return fail('ASSET_TAG_EXISTS',409);throw error}if(b.custodian||b.location)await sb.from('custody_events').insert({entity_id:entityId,asset_id:a.id,custodian_name:clean(b.custodian),location_name:clean(b.location),created_by:user.id});await audit(entityId,user.id,'ASSET_CREATED',{...b,assetNature:prof.assetNature,captureProfile:prof.captureProfile},a.id);return json(a,201)}catch(e){console.error('asset create',e);return fail('ASSET_CREATE_FAILED',500)}
  }
  let m=p.match(/^\/api\/assets\/([^/]+)$/);if(m&&req.method==='GET'){const a=await assetById(m[1],entityId);if(!a||!inRoadScope(a.capture_profile))return fail('NOT_FOUND',404);const [{data:events},{data:verifications}]=await Promise.all([sb.from('audit_events').select('event_type,data,occurred_at').eq('entity_id',entityId).eq('asset_id',a.id).order('id',{ascending:false}).limit(100),sb.from('verifications').select('*').eq('entity_id',entityId).eq('asset_id',a.id).order('captured_at',{ascending:false})]);return json({...a,events:events||[],verifications:verifications||[]})}
  if(m&&req.method==='PATCH'){const b=await body(req);const a=await assetById(m[1],entityId);if(!a||!inRoadScope(a.capture_profile))return fail('NOT_FOUND',404);if(b.revision!=null&&Number(b.revision)!==Number(a.revision))return fail('REVISION_CONFLICT',409,{currentRevision:a.revision});const registerError=registerEditError(a,b);if(registerError)return fail(registerError,409);if(b.domainMetadata!==undefined){const prev=a.domain_metadata||{};const complete=typeof prev.municipality==='string'&&prev.municipality.trim()&&typeof prev.widthM==='number';/* Roads imported before municipality and width were required stay editable. */const metaError=roadMetadataError(b.domainMetadata??{},complete?a.capture_profile:'legacy-road');if(metaError)return fail(metaError,422)}const patch:any={revision:Number(a.revision||0)+1,updated_at:new Date().toISOString()};for(const [k,v] of [['name','name'],['serialNumber','serial_number'],['custodian','current_custodian_name'],['condition','condition'],['status','status'],['carryingValue','carrying_value'],['financialMatchState','financial_match_state'],['parentAssetId','parent_asset_id'],['domainMetadata','domain_metadata']] as any)if(b[k]!==undefined)patch[v]=b[k];if(b.captureProfile!==undefined||b.assetNature!==undefined){const prof=normalizeAssetProfile(a.name,b.captureProfile??a.capture_profile,b.assetNature??a.asset_nature);if(!inRoadScope(prof.captureProfile))return fail('ROAD_INFRASTRUCTURE_ONLY',422);patch.capture_profile=prof.captureProfile;patch.asset_nature=prof.assetNature}const {data:r}=await sb.from('assets').update(patch).eq('id',a.id).eq('entity_id',entityId).select('*').single();await audit(entityId,user.id,'ASSET_UPDATED',{changes:b},a.id);return json(r)}
  m=p.match(/^\/api\/assets\/([^/]+)\/financial$/);if(m){const a=await assetById(m[1],entityId);if(!a)return fail('NOT_FOUND',404);const {data:depreciation}=await sb.from('depreciation_runs').select('*').eq('entity_id',entityId).eq('asset_id',a.id).order('created_at',{ascending:false}).limit(50);return json({asset:a,depreciation:depreciation||[]})}
  if(p==='/api/domain-captures'&&req.method==='GET'){const limit=Math.min(Math.max(Number(url.searchParams.get('limit')||100),1),500),offset=Math.max(0,Math.min(Number(url.searchParams.get('offset')||0)||0,1000000));let q=sb.from('domain_captures').select('*').eq('entity_id',entityId).order('captured_at',{ascending:false}).range(offset,offset+limit-1);const assetId=url.searchParams.get('assetId'),status=url.searchParams.get('status'),profile=url.searchParams.get('captureProfile'),captureType=url.searchParams.get('captureType');if(url.searchParams.get('mine')==='1')q=q.eq('captured_by',user.id);if(url.searchParams.get('fieldOnly')==='1')q=q.in('capture_type',[...CAPTURE_KINDS]);if(captureType)q=q.eq('capture_type',captureType);if(assetId)q=q.eq('asset_id',assetId);if(status)q=q.eq('status',status);if(profile)q=q.eq('capture_profile',profile);const {data,error}=await q;if(error)return fail('DOMAIN_CAPTURES_UNAVAILABLE',500);return json({items:data||[],offset,limit})}
  // Field observations can be corrected while staged, without destroying the previous version.
  // Each version is retained on the capture itself and in the immutable audit ledger.
  m=p.match(/^\/api\/domain-captures\/([0-9a-f-]{36})\/amend$/i);
  if(m&&req.method==='PATCH'){
    const editorRoles=['System Administrator','Administrator','Asset Manager','Field Verifier'];
    if(!editorRoles.includes(String(user.role||'')))return fail('FORBIDDEN',403);
    const b=await body(req),reason=typeof b.reason==='string'?b.reason.trim():'';
    if(reason.length<5||reason.length>500)return fail('AMENDMENT_REASON_REQUIRED',422);
    if(typeof b.expectedUpdatedAt!=='string'||!Number.isFinite(Date.parse(b.expectedUpdatedAt)))
      return fail('EXPECTED_CAPTURE_VERSION_REQUIRED',422);
    const {data:original,error:originalError}=await sb.from('domain_captures').select('*')
      .eq('entity_id',entityId).eq('id',m[1]).maybeSingle();
    if(originalError)return fail('DOMAIN_CAPTURE_LOOKUP_FAILED',500);
    if(!original)return fail('CAPTURE_NOT_FOUND',404);
    if(original.capture_type!=='TMH9_VISUAL_DRAFT'&&!CAPTURE_KINDS.includes(String(original.capture_type) as any))return fail('NOT_FIELD_OBSERVATION',422);
    const privileged=['System Administrator','Administrator'].includes(String(user.role||''));
    if(String(original.captured_by)!==String(user.id)&&!privileged)return fail('NOT_YOUR_CAPTURE',403);
    if(original.status!=='Staged')return fail('CAPTURE_NOT_EDITABLE_AFTER_DELIVERY',409);
    if(['TMH9_VISUAL_DRAFT','TMH19_STRUCTURE_INSPECTION'].includes(original.capture_type)){
      const table=original.capture_type==='TMH9_VISUAL_DRAFT'?'assetv_road_assessment_reviews':'assetv_tmh19_inspection_reviews';
      const key=original.capture_type==='TMH9_VISUAL_DRAFT'?'draft_id':'capture_id';
      const {data:review,error:reviewError}=await sb.from(table).select('id').eq('entity_id',entityId).eq(key,original.id).maybeSingle();
      if(reviewError)return fail('REVIEW_STATE_UNAVAILABLE',503);
      if(review)return fail('CAPTURE_ALREADY_REVIEWED',409);
    }
    if(String(original.updated_at)!==b.expectedUpdatedAt)return fail('CAPTURE_CHANGED_RELOAD',409);
    const a=await assetById(original.asset_id,entityId);
    if(!a||a.capture_profile!==original.capture_profile)return fail('CAPTURE_ASSET_NOT_FOUND',409);
    if(!b.payload||typeof b.payload!=='object'||Array.isArray(b.payload))return fail('INVALID_FIELD_PAYLOAD',422);
    const prepared=prepareAmendment(original,b,a,validateUnifiedRoadDraft);if(prepared.issue)return fail(prepared.issue,422);
    const payload=prepared.payload;
    if(JSON.stringify(canonical(payload))===JSON.stringify(canonical(original.payload)))
      return fail('NO_AMENDMENT_CHANGES',422);
    const context=original.source_context&&typeof original.source_context==='object'&&
      !Array.isArray(original.source_context)?original.source_context:{};
    const previousAmendments=Array.isArray(context.amendments)?context.amendments:[];
    const amendedAt=new Date(Math.max(Date.now(),Date.parse(original.updated_at)+1)).toISOString();
    const history=[...previousAmendments,{priorPayload:original.payload,reason,amendedBy:user.id,
      amendedAt,previousUpdatedAt:original.updated_at}];
    const {data:updated,error:updateError}=await sb.from('domain_captures')
      .update({payload,source_context:{...context,amendments:history},updated_at:amendedAt})
      .eq('entity_id',entityId).eq('id',original.id).eq('status','Staged')
      .eq('updated_at',b.expectedUpdatedAt)
      .select('*').maybeSingle();
    if(updateError)return fail(String(updateError.message||'').includes('CAPTURE_ALREADY_REVIEWED')?'CAPTURE_ALREADY_REVIEWED':'FIELD_AMENDMENT_FAILED',String(updateError.message||'').includes('CAPTURE_ALREADY_REVIEWED')?409:500);
    if(!updated)return fail('CAPTURE_CHANGED_RELOAD',409);
    await audit(entityId,user.id,'FIELD_CAPTURE_AMENDED',{
      captureId:original.id,captureType:original.capture_type,
      amendmentNumber:history.length,reason,priorPayload:original.payload,newPayload:payload
    },original.asset_id);
    return json({capture:updated});
  }
  if(p==='/api/domain-captures'&&req.method==='POST'){const b=await body(req);if(!b.assetId||!b.captureType||!b.idempotencyKey)return fail('MISSING_FIELDS');const a=await assetById(b.assetId,entityId);if(!a)return fail('ASSET_NOT_FOUND',404);const prof=normalizeAssetProfile(a.name,b.captureProfile||a.capture_profile,b.assetNature||a.asset_nature);if(String(b.captureType)==='TMH9_VISUAL_DRAFT'){
 if(!['System Administrator','Administrator','Asset Manager','Field Verifier'].includes(String(user.role)))return fail('FORBIDDEN',403);
 if(prof.captureProfile!=='road-linear')return fail('ROAD_ASSET_REQUIRED');
 if(typeof b.idempotencyKey!=='string'||!/^[-0-9a-f]{36}$/i.test(b.idempotencyKey))return fail('INVALID_IDEMPOTENCY_KEY');
 if(Array.isArray(b.evidenceIds)&&b.evidenceIds.length>12)return fail('TOO_MANY_EVIDENCE_ITEMS');
 if(Array.isArray(b.evidenceIds)&&b.evidenceIds.some((e:any)=>typeof e!=='string'||!/^[0-9a-f-]{36}$/i.test(e)))return fail('INVALID_EVIDENCE_ID');
 const issue=validateUnifiedRoadDraft(b.payload);if(issue)return fail(issue);
 b.captureProfile='road-linear';b.assetNature='Immovable';b.schemaVersion='riskgrid-tmh9-draft-v1';
 b.queueDelivery=false;b.externalSystem=null;b.externalAction=null;b.externalRecordId=null;b.requestPayload=null;
 b.sourceContext={origin:'asset-v-roads-integrated',catalogue:'riskgrid-tmh9',engineeringApproval:false};
 b.capturedAt=new Date().toISOString();
}
  if(CAPTURE_KINDS.includes(String(b.captureType) as any)){
    if(!['System Administrator','Administrator','Asset Manager','Field Verifier'].includes(String(user.role)))return fail('FORBIDDEN',403);
    if(typeof b.idempotencyKey!=='string'||!/^[-0-9a-f]{36}$/i.test(b.idempotencyKey))return fail('INVALID_IDEMPOTENCY_KEY',422);
    const issue=validateFieldCapture(String(b.captureType),b.payload,a.capture_profile);
    if(issue)return fail(issue,422);
    b.payload={...b.payload,roadId:a.asset_tag};
    b.captureProfile=a.capture_profile;b.assetNature='Immovable';b.queueDelivery=false;
    b.externalSystem=null;b.externalAction=null;b.externalRecordId=null;b.requestPayload=null;
    b.sourceContext={origin:'asset-v-roads-field-v1',engineeringApproval:false};
    b.capturedAt=new Date().toISOString();
  }
  const evidenceIds=(Array.isArray(b.evidenceIds)?b.evidenceIds:[]).filter(Boolean);if(evidenceIds.length){const {count}=await sb.from('evidence').select('id',{count:'exact',head:true}).eq('entity_id',entityId).eq('asset_id',a.id).eq('status','Stored').in('id',evidenceIds);if(Number(count||0)!==evidenceIds.length)return fail('INVALID_OR_UNSTORED_EVIDENCE')}const row:any={entity_id:entityId,asset_id:a.id,capture_profile:prof.captureProfile,capture_type:String(b.captureType),schema_version:String(b.schemaVersion||'1'),external_system:clean(b.externalSystem),external_action:clean(b.externalAction),external_record_id:clean(b.externalRecordId),payload:b.payload||{},source_context:b.sourceContext||{},evidence_ids:evidenceIds,status:'Staged',idempotency_key:String(b.idempotencyKey),captured_by:user.id,captured_at:b.capturedAt||new Date().toISOString()};let {data:cap,error}=await sb.from('domain_captures').insert(row).select('*').single();if(error?.code==='23505'){const old=await sb.from('domain_captures').select('*').eq('entity_id',entityId).eq('idempotency_key',row.idempotency_key).maybeSingle();if(String(b.captureType)==='TMH9_VISUAL_DRAFT'&&old.data&&(old.data.capture_type!=='TMH9_VISUAL_DRAFT'||JSON.stringify(canonical(old.data.payload))!==JSON.stringify(canonical(row.payload))))return fail('IDEMPOTENCY_CONFLICT',409);cap=old.data;error=old.error}if(error||!cap)return fail('DOMAIN_CAPTURE_FAILED',500);let delivery=null;if(b.queueDelivery!==false&&b.externalSystem){const {data:conn}=await sb.from('integration_connections').select('id,name,kind,status,endpoint').eq('entity_id',entityId).ilike('kind',String(b.externalSystem)).eq('status','Connected').limit(1).maybeSingle();if(conn?.id){const deliveryKey=`${row.idempotency_key}:${String(b.externalSystem).toLowerCase()}`;const ins=await sb.from('integration_deliveries').insert({entity_id:entityId,connection_id:conn.id,domain_capture_id:cap.id,destination:String(b.externalSystem),idempotency_key:deliveryKey,request_payload:b.requestPayload||b.payload||{},status:'Pending'}).select('*').single();if(ins.error?.code==='23505'){const old=await sb.from('integration_deliveries').select('*').eq('entity_id',entityId).eq('idempotency_key',deliveryKey).maybeSingle();delivery=old.data}else if(!ins.error)delivery=ins.data;if(delivery){await sb.from('domain_captures').update({status:'Queued',updated_at:new Date().toISOString()}).eq('id',cap.id);cap={...cap,status:'Queued'}}}}await audit(entityId,user.id,'DOMAIN_CAPTURE_STAGED',{domainCaptureId:cap.id,captureType:cap.capture_type,captureProfile:cap.capture_profile,externalSystem:cap.external_system,deliveryId:delivery?.id||null},a.id);if(delivery?.id)scheduleIntegrationDelivery(delivery.id);return json({capture:cap,delivery},201)}
  if(p==='/api/integration-deliveries'&&req.method==='GET'){if(!['System Administrator','Administrator','Asset Manager'].includes(String(user.role)))return fail('FORBIDDEN',403);const limit=Math.min(Math.max(Number(url.searchParams.get('limit')||100),1),500);let q=sb.from('integration_deliveries').select('*,domain_captures(asset_id,capture_type,capture_profile,external_system,external_action)').eq('entity_id',entityId).order('created_at',{ascending:false}).limit(limit);const status=url.searchParams.get('status');if(status)q=q.eq('status',status);const {data,error}=await q;if(error)return fail('DELIVERIES_UNAVAILABLE',500);return json({items:data||[]})}
  m=p.match(/^\/api\/integration-deliveries\/([^/]+)\/retry$/);if(m&&req.method==='POST'){if(!adminAllowed)return fail('FORBIDDEN',403);const {data:d}=await sb.from('integration_deliveries').select('*,domain_captures(asset_id)').eq('id',m[1]).eq('entity_id',entityId).maybeSingle();if(!d)return fail('NOT_FOUND',404);if(d.status==='Delivered')return fail('ALREADY_DELIVERED',409);const now=new Date().toISOString();const {data:r}=await sb.from('integration_deliveries').update({status:'Pending',next_attempt_at:now,last_error:null,updated_at:now}).eq('id',d.id).select('*').single();await sb.from('domain_captures').update({status:'Queued',updated_at:now}).eq('id',d.domain_capture_id);await audit(entityId,user.id,'INTEGRATION_DELIVERY_REQUEUED',{deliveryId:d.id,previousStatus:d.status},d.domain_captures?.asset_id||null);scheduleIntegrationDelivery(d.id);return json(r)}
  m=p.match(/^\/api\/assets\/([^/]+)\/external-links$/);if(m&&req.method==='GET'){const a=await assetById(m[1],entityId);if(!a)return fail('NOT_FOUND',404);const {data,error}=await sb.from('asset_external_links').select('*').eq('entity_id',entityId).eq('asset_id',a.id).order('created_at',{ascending:true});if(error)return fail('EXTERNAL_LINKS_UNAVAILABLE',500);return json({items:data||[]})}
  m=p.match(/^\/api\/assets\/([^/]+)\/external-links\/rrams$/);if(m&&req.method==='PUT'){if(!adminAllowed&&!['Asset Manager'].includes(String(user.role)))return fail('FORBIDDEN',403);const a=await assetById(m[1],entityId);if(!a)return fail('NOT_FOUND',404);const b=await body(req);if(!b.externalId||!b.externalType)return fail('MISSING_FIELDS');const row={entity_id:entityId,asset_id:a.id,external_system:'RRAMS',external_type:String(b.externalType),external_id:String(b.externalId).trim(),status:b.status||'Active',metadata:b.metadata||{},created_by:user.id,updated_at:new Date().toISOString()};const {data,error}=await sb.from('asset_external_links').upsert(row,{onConflict:'entity_id,asset_id,external_system'}).select('*').single();if(error)return fail(error.code==='23505'?'EXTERNAL_ID_ALREADY_LINKED':'EXTERNAL_LINK_SAVE_FAILED',error.code==='23505'?409:500);const recovered=data.status==='Active'?await stageLatestVerificationForRiskGrid(entityId,user.id,a,data):null;await audit(entityId,user.id,'EXTERNAL_ASSET_LINK_SAVED',{system:'RRAMS',externalType:data.external_type,externalId:data.external_id,status:data.status,recovered},a.id);return json({...data,recovered})}
  m=p.match(/^\/api\/documents\/([^/]+)$/);if(m){const {data}=await sb.from('evidence').select('id,kind,original_filename,content_type,size_bytes,sha256,status,stored_at,created_at').eq('entity_id',entityId).eq('asset_id',m[1]).order('created_at',{ascending:false});return json({items:data||[]})}
  m=p.match(/^\/api\/custody\/([^/]+)$/);if(m){const {data}=await sb.from('custody_events').select('*').eq('entity_id',entityId).eq('asset_id',m[1]).order('started_at',{ascending:false});return json({items:data||[]})}
  m=p.match(/^\/api\/maintenance\/([^/]+)$/);if(m&&req.method==='GET'){const {data}=await sb.from('maintenance_events').select('*').eq('entity_id',entityId).eq('asset_id',m[1]).order('created_at',{ascending:false});return json({items:data||[]})}
  if(p==='/api/maintenance'&&req.method==='POST'){const b=await body(req);const road=await assetById(String(b.assetId||''),entityId);if(!road||!inRoadScope(road.capture_profile))return fail('ROAD_ASSET_REQUIRED',422);const key=clean(b.idempotencyKey);let {data:r,error}=await sb.from('maintenance_events').insert({entity_id:entityId,asset_id:b.assetId,kind:b.kind||'Maintenance',notes:clean(b.notes),provider:clean(b.provider),service_date:clean(b.serviceDate),cost:Number(b.cost||0),reference_number:clean(b.referenceNumber),created_by:user.id,idempotency_key:key}).select('*').single();if(error?.code==='23505'&&key){const old=await sb.from('maintenance_events').select('*').eq('entity_id',entityId).eq('idempotency_key',key).maybeSingle();return json(old.data)}if(error)return fail('MAINTENANCE_FAILED',500);await audit(entityId,user.id,'MAINTENANCE_LOGGED',{maintenanceId:r.id,kind:r.kind,provider:r.provider,serviceDate:r.service_date,cost:r.cost,idempotencyKey:key},b.assetId);return json(r,201)}
  if(p==='/api/exceptions'&&req.method==='GET'){const limit=Math.min(Number(url.searchParams.get('limit')||200),1000);const {data:xs}=await sb.from('exceptions').select('*,assets(asset_tag),users!exceptions_opened_by_fkey(display_name)').eq('entity_id',entityId).order('created_at',{ascending:false}).limit(limit);return json({items:(xs||[]).map((x:any)=>({...x,asset_tag:x.assets?.asset_tag||null,opened_by_name:x.users?.display_name||null}))})}
  if(p==='/api/exceptions'&&req.method==='POST'){const b=await body(req);const key=clean(b.idempotencyKey);let {data:x,error}=await sb.from('exceptions').insert({entity_id:entityId,asset_id:clean(b.assetId),type:b.type||'Manual exception',severity:b.severity||'Medium',details:b.details||{},opened_by:user.id,idempotency_key:key}).select('*').single();if(error?.code==='23505'&&key){const old=await sb.from('exceptions').select('*').eq('entity_id',entityId).eq('idempotency_key',key).maybeSingle();return json(old.data)}if(error)return fail('EXCEPTION_CREATE_FAILED',500);await audit(entityId,user.id,'EXCEPTION_RAISED',{...b,idempotencyKey:key},b.assetId||null);return json(x,201)}
  m=p.match(/^\/api\/exceptions\/([^/]+)\/resolve$/);if(m&&req.method==='POST'){const b=await body(req);const {data:x}=await sb.from('exceptions').update({status:'Resolved',resolution:b.resolution,resolved_by:user.id,resolved_at:new Date().toISOString()}).eq('id',m[1]).eq('entity_id',entityId).select('*').maybeSingle();if(!x)return fail('NOT_FOUND',404);await audit(entityId,user.id,'EXCEPTION_RESOLVED',{resolution:b.resolution},x.asset_id);return json(x)}
  if(p==='/api/approvals'&&req.method==='GET'){const status=url.searchParams.get('status')||'Pending';const {data:xs}=await sb.from('approvals').select('*,assets(asset_tag,name),users!approvals_maker_id_fkey(display_name)').eq('entity_id',entityId).eq('status',status).order('created_at');return json({items:(xs||[]).map((x:any)=>({...x,asset_tag:x.assets?.asset_tag||null,asset_name:x.assets?.name||null,maker_name:x.users?.display_name||null}))})}
  if(p==='/api/approvals'&&req.method==='POST'){const b=await body(req);if(!b.type)return fail('TYPE_REQUIRED');const key=clean(b.idempotencyKey);let {data:x,error}=await sb.from('approvals').insert({entity_id:entityId,asset_id:clean(b.assetId),type:b.type,reason:clean(b.reason),payload:b.payload||{},maker_id:user.id,idempotency_key:key}).select('*').single();if(error?.code==='23505'&&key){const old=await sb.from('approvals').select('*').eq('entity_id',entityId).eq('idempotency_key',key).maybeSingle();return json(old.data)}if(error)return fail('APPROVAL_CREATE_FAILED',500);await audit(entityId,user.id,`${String(b.type).toUpperCase()}_REQUESTED`,{approvalId:x.id,reason:b.reason,payload:b.payload||{},idempotencyKey:key},b.assetId||null);return json(x,201)}
  m=p.match(/^\/api\/(transfers|disposals|financial\/impairments|financial\/depreciation)\/([^/]+)\/decision$/);if(m&&req.method==='POST'){
    if(!APPROVER_ROLES.includes(String(user.role)))return fail('FORBIDDEN',403);
    const b=await body(req);if(!['Approved','Rejected'].includes(String(b.decision)))return fail('INVALID_DECISION');
    const types:any={transfers:'Transfer',disposals:'Disposal','financial/impairments':'Impairment','financial/depreciation':'Depreciation'};const type=types[m[1]];
    const {data:r,error}=await sb.rpc('assetv_decide_approval_v1',{p_entity:entityId,p_approval:m[2],p_actor:user.id,p_type:type,p_decision:b.decision,p_comment:String(b.comment||'')});
    if(error){const code=String(error.message||'');const known=['FORBIDDEN','NOT_FOUND','SELF_APPROVAL_BLOCKED','ALREADY_DECIDED','ASSET_NOT_FOUND','INVALID_DECISION'];return fail(known.includes(code)?code:'APPROVAL_DECISION_UNAVAILABLE',code==='SELF_APPROVAL_BLOCKED'||code==='FORBIDDEN'?403:code==='ALREADY_DECIDED'?409:503);}
    if(!r)return fail('APPROVAL_DECISION_UNAVAILABLE',503);
    await audit(entityId,user.id,`${type.toUpperCase()}_${String(b.decision).toUpperCase()}`,{approvalId:r.id,comment:b.comment,payload:r.payload,registerApplied:b.decision==='Approved'},r.asset_id);
    return json(r);
  }
  if(p==='/api/notifications'){const {data:xs}=await sb.from('notifications').select('*').eq('entity_id',entityId).order('created_at',{ascending:false}).limit(100);const items=(xs||[]).filter((x:any)=>!x.user_id||x.user_id===user.id);return json({items,unread:items.filter((x:any)=>!x.read_at).length})}
  m=p.match(/^\/api\/notifications\/([^/]+)\/read$/);if(m&&req.method==='POST'){await sb.from('notifications').update({read_at:new Date().toISOString()}).eq('id',m[1]).eq('entity_id',entityId);return json({ok:true})}
  if(p==='/api/campaigns'&&req.method==='GET'){const {data}=await sb.from('campaigns').select('*').eq('entity_id',entityId).order('created_at',{ascending:false});return json({items:data||[]})}
  if(p==='/api/campaigns'&&req.method==='POST'){const b=await body(req);const {data:r}=await sb.from('campaigns').insert({entity_id:entityId,name:b.name,status:b.status||'Active',starts_at:clean(b.startsAt),ends_at:clean(b.endsAt)}).select('*').single();return json(r,201)}
  if(p==='/api/reconciliation/runs'){const {data}=await sb.from('reconciliation_runs').select('*').eq('entity_id',entityId).order('created_at',{ascending:false});return json({items:data||[]})}
  if(p==='/api/evidence/presign'&&req.method==='POST'){
    const b=await body(req);if(!b.assetId||!b.sha256)return fail('MISSING_FIELDS');
    if(!/^[0-9a-f]{64}$/i.test(String(b.sha256))||!Number.isSafeInteger(Number(b.sizeBytes))||Number(b.sizeBytes)<1||Number(b.sizeBytes)>50*1024*1024)return fail('INVALID_OR_OVERSIZED_EVIDENCE',422);
    await ensureBucket();if(!(await assetById(b.assetId,entityId)))return fail('ASSET_NOT_FOUND',404);
    const eid=id(),key=`${entityId}/${b.assetId}/${eid}/${String(b.originalFilename||eid+'.bin').replace(/[^a-zA-Z0-9._-]+/g,'_').slice(0,120)}`;
    const inserted=await sb.from('evidence').insert({id:eid,entity_id:entityId,asset_id:b.assetId,kind:b.kind||'file',original_filename:clean(b.originalFilename),storage_key:key,content_type:b.contentType||'application/octet-stream',size_bytes:Number(b.sizeBytes),sha256:b.sha256,created_by:user.id});
    if(inserted.error)return fail('EVIDENCE_RECORD_FAILED',500);
    const signed=await sb.storage.from(BUCKET).createSignedUploadUrl(key,{upsert:false});if(signed.error)return fail('EVIDENCE_PRESIGN_FAILED',500);
    return json({evidenceId:eid,uploadUrl:signed.data.signedUrl,uploadToken:signed.data.token,storagePath:key});
  }
  if(p==='/api/evidence/renew-upload'&&req.method==='POST'){
    const b=await body(req);
    const {data:e,error}=await sb.from('evidence').select('id,asset_id,storage_key,status,created_by').eq('id',b.evidenceId).eq('entity_id',entityId).eq('created_by',user.id).maybeSingle();
    if(error)return fail('EVIDENCE_LOOKUP_FAILED',503);
    if(!e||!(await assetById(e.asset_id,entityId)))return fail('NOT_FOUND',404);
    if(e.status==='Stored')return fail('EVIDENCE_ALREADY_STORED',409);
    const signed=await sb.storage.from(BUCKET).createSignedUploadUrl(e.storage_key,{upsert:false});
    if(signed.error)return fail('EVIDENCE_RENEW_FAILED',503);
    return json({evidenceId:e.id,uploadUrl:signed.data.signedUrl});
  }
  if(p==='/api/evidence/finalize'&&req.method==='POST'){
    const b=await body(req),{data:e,error}=await sb.from('evidence').select('*').eq('id',b.evidenceId).eq('entity_id',entityId).maybeSingle();
    if(error)return fail('EVIDENCE_LOOKUP_FAILED',503);if(!e)return fail('NOT_FOUND',404);
    if(e.status==='Stored')return json(e); // Lost response: acknowledge the original receipt without another audit event.
    const dl=await sb.storage.from(BUCKET).download(e.storage_key);if(dl.error)return fail('EVIDENCE_MISSING',400);
    const bytes=new Uint8Array(await dl.data.arrayBuffer());
    if(bytes.length!==Number(e.size_bytes)||await sha(bytes)!==e.sha256){await sb.storage.from(BUCKET).remove([e.storage_key]);return fail('HASH_MISMATCH')}
    const {data:r,error:storeError}=await sb.from('evidence').update({status:'Stored',stored_at:new Date().toISOString()}).eq('id',e.id).select('*').single();
    if(storeError||!r)return fail('EVIDENCE_FINALIZE_FAILED',503);
    await audit(entityId,user.id,'EVIDENCE_STORED',{evidenceId:r.id,sha256:r.sha256,storage:'supabase'},r.asset_id);return json(r);
  }
  // RRAMS media handoff: never return a permanent public evidence URL.
  // Restricted to actual evidence IDs attached to scoped road field captures.
  m=p.match(/^\/api\/rrams\/evidence\/([0-9a-f-]{36})\/original$/);
  if(m&&req.method==='GET'){
    if(!['System Administrator','Administrator','Asset Manager'].includes(String(user.role)))
      return fail('FORBIDDEN',403);
    const {data:e,error:eError}=await sb.from('evidence')
      .select('id,asset_id,storage_key,sha256,size_bytes,content_type,original_filename,status')
      .eq('id',m[1]).eq('entity_id',entityId).eq('status','Stored').maybeSingle();
    if(eError)return fail('EVIDENCE_LOOKUP_FAILED',503);
    if(!e||!(await assetById(e.asset_id,entityId)))return fail('NOT_FOUND',404);
    const {data:link,error:linkError}=await sb.from('domain_captures').select('id')
      .eq('entity_id',entityId).eq('asset_id',e.asset_id)
      .in('capture_profile',[...ROAD_SCOPE_PROFILES])
      .contains('evidence_ids',[e.id]).limit(1).maybeSingle();
    if(linkError)return fail('EVIDENCE_REFERENCE_LOOKUP_FAILED',503);
    if(!link)return fail('EVIDENCE_NOT_LINKED_TO_ROAD_CAPTURE',403);
    const declaredSize=Number(e.size_bytes);
    if(!Number.isSafeInteger(declaredSize)||declaredSize<0||declaredSize>25*1024*1024)
      return fail('EVIDENCE_EXCEEDS_PACKAGE_LIMIT',413);
    const result=await sb.storage.from(BUCKET).download(e.storage_key);
    if(result.error||!result.data)return fail('EVIDENCE_MISSING',404);
    const bytes=new Uint8Array(await result.data.arrayBuffer());
    if(bytes.length!==declaredSize||await sha(bytes)!==e.sha256){
      await audit(entityId,user.id,'RRAMS_ORIGINAL_EVIDENCE_INTEGRITY_FAILED',{evidenceId:e.id},e.asset_id);
      return fail('ORIGINAL_EVIDENCE_INTEGRITY_FAILED',409);
    }
    await audit(entityId,user.id,'RRAMS_ORIGINAL_EVIDENCE_DOWNLOADED',
      {evidenceId:e.id,sha256:e.sha256,sizeBytes:bytes.length},e.asset_id);
    return new Response(bytes,{status:200,headers:{
      ...cors,'Content-Type':'application/octet-stream','Cache-Control':'private, no-store',
      'Content-Disposition':'attachment; filename="asset-v-original-'+e.id+'.bin"',
      'X-Content-Type-Options':'nosniff','X-Evidence-SHA256':e.sha256,
      'Access-Control-Expose-Headers':'X-Evidence-SHA256'
    }});
  }
  const nativeEvidenceTicket=await evidenceDownloadTicket(req,p,entityId,{sb,bucket:BUCKET,json,fail});if(nativeEvidenceTicket)return nativeEvidenceTicket;
  m=p.match(/^\/api\/evidence\/([^/]+)\/download$/);if(m){const {data:e}=await sb.from('evidence').select('*').eq('id',m[1]).eq('entity_id',entityId).eq('status','Stored').maybeSingle();if(!e)return fail('NOT_FOUND',404);const s=await sb.storage.from(BUCKET).createSignedUrl(e.storage_key,60,{download:e.original_filename||true});if(s.error)return fail('DOWNLOAD_FAILED',500);return Response.redirect(s.data.signedUrl,302)}
  if(p==='/api/verifications'&&req.method==='POST'){
    const b=await body(req),evidenceIds=(Array.isArray(b.evidenceIds)?b.evidenceIds:[]).filter(Boolean);if(!evidenceIds.length)return fail('EVIDENCE_REQUIRED');
    const a=await assetById(b.assetId,entityId);if(!a)return fail('NOT_FOUND',404);if(b.revision!=null&&Number(b.revision)!==Number(a.revision))return fail('REVISION_CONFLICT',409,{currentRevision:a.revision});
    const {count}=await sb.from('evidence').select('id',{count:'exact',head:true}).eq('entity_id',entityId).eq('asset_id',a.id).eq('status','Stored').in('id',evidenceIds);if(Number(count||0)!==evidenceIds.length)return fail('INVALID_OR_UNSTORED_EVIDENCE');
    const confidence=[b.serialMatched,b.custodianConfirmed,b.locationMatched].filter(Boolean).length/3*100,capturedAt=b.capturedAt||new Date().toISOString(),idem=clean(b.idempotencyKey);
    const {data:v,error}=await sb.from('verifications').insert({entity_id:entityId,asset_id:a.id,verifier_id:user.id,confidence_score:confidence,serial_matched:!!b.serialMatched,custodian_confirmed:!!b.custodianConfirmed,location_matched:!!b.locationMatched,condition:b.condition||a.condition,latitude:clean(b.latitude),longitude:clean(b.longitude),accuracy_m:clean(b.accuracyM),evidence_ids:evidenceIds,captured_at:capturedAt,idempotency_key:idem}).select('*').single();
    if(error&&error.code==='23505'){const {data:old}=await sb.from('verifications').select('*').eq('idempotency_key',b.idempotencyKey).maybeSingle();return json(old)}if(error)return fail('VERIFICATION_FAILED',500);
    await sb.from('assets').update({verification_status:'Verified',verification_confidence:confidence,condition:b.condition||a.condition,revision:Number(a.revision||0)+1,updated_at:new Date().toISOString()}).eq('id',a.id);
    let integration:any=null;
    const {data:link}=await sb.from('asset_external_links').select('*').eq('entity_id',entityId).eq('asset_id',a.id).ilike('external_system','RRAMS').eq('status','Active').limit(1).maybeSingle();
    if(link){
      const captureKey=`verification:${v.id}`,payload={asset:{id:a.id,assetTag:a.asset_tag,name:a.name,assetNature:a.asset_nature,captureProfile:a.capture_profile,condition:b.condition||a.condition},external:{system:'RRAMS',type:link.external_type,id:link.external_id,metadata:link.metadata||{}},verification:{id:v.id,capturedAt,confidence,serialMatched:!!b.serialMatched,custodianConfirmed:!!b.custodianConfirmed,locationMatched:!!b.locationMatched,condition:b.condition||a.condition,position:b.latitude!=null&&b.longitude!=null?{latitude:Number(b.latitude),longitude:Number(b.longitude),accuracyM:b.accuracyM==null?null:Number(b.accuracyM)}:null,evidenceIds},source:{application:'Asset V',verifierId:user.id}};
      let {data:cap,error:ce}=await sb.from('domain_captures').insert({entity_id:entityId,asset_id:a.id,capture_profile:a.capture_profile||'movable-general',capture_type:'asset.verification',schema_version:'1',external_system:'RRAMS',external_action:'assetv.capture',external_record_id:link.external_id,payload,source_context:{verificationId:v.id,linkId:link.id},evidence_ids:evidenceIds,status:'Staged',idempotency_key:captureKey,captured_by:user.id,captured_at:capturedAt}).select('*').single();
      if(ce?.code==='23505'){const old=await sb.from('domain_captures').select('*').eq('entity_id',entityId).eq('idempotency_key',captureKey).maybeSingle();cap=old.data;ce=old.error}
      if(!ce&&cap){
        const {data:conn}=await sb.from('integration_connections').select('id').eq('entity_id',entityId).ilike('kind','RRAMS').eq('status','Connected').limit(1).maybeSingle();
        if(conn?.id){
          const deliveryKey=`${captureKey}:rrams`,requestPayload={action:'assetv.capture',idempotencyKey:captureKey,data:payload};
          let {data:d,error:de}=await sb.from('integration_deliveries').insert({entity_id:entityId,connection_id:conn.id,domain_capture_id:cap.id,destination:'RRAMS',idempotency_key:deliveryKey,request_payload:requestPayload,status:'Pending'}).select('*').single();
          if(de?.code==='23505'){const old=await sb.from('integration_deliveries').select('*').eq('entity_id',entityId).eq('idempotency_key',deliveryKey).maybeSingle();d=old.data;de=old.error}
          if(!de&&d){await sb.from('domain_captures').update({status:'Queued',updated_at:new Date().toISOString()}).eq('id',cap.id);integration={captureId:cap.id,deliveryId:d.id,status:'Queued'};scheduleIntegrationDelivery(d.id)}
        }else integration={captureId:cap.id,deliveryId:null,status:'Staged'};
      }
    }
    await audit(entityId,user.id,'ASSET_VERIFIED',{verificationId:v.id,confidence,riskGridLinkId:link?.id||null,integration},a.id);
    return json({...v,integration},201)
  }
  if(p==='/api/sync/batch'&&req.method==='POST'){const b=await body(req);const results=[];for(const ev of b.events||[]){try{const a=await assetById(ev.assetId,entityId);if(!a){results.push({state:'failed',error:'ASSET_NOT_FOUND'});continue}if(ev.baseRevision!=null&&Number(ev.baseRevision)!==Number(a.revision)){results.push({state:'conflict',error:'REVISION_CONFLICT',currentRevision:a.revision});continue}if(ev.type==='EXCEPTION_RAISE')await sb.from('exceptions').insert({entity_id:entityId,asset_id:a.id,type:ev.payload?.type||'Field exception',severity:ev.payload?.severity||'Medium',details:ev.payload||{},opened_by:user.id});else if(ev.type==='CONDITION_UPDATE')await sb.from('assets').update({condition:ev.payload?.condition||a.condition,revision:Number(a.revision||0)+1,updated_at:new Date().toISOString()}).eq('id',a.id);else if(ev.type==='CUSTODY_CONFIRM')await sb.from('custody_events').insert({entity_id:entityId,asset_id:a.id,custodian_name:ev.payload?.custodian||a.current_custodian_name,location_name:ev.payload?.location||null,created_by:user.id});else if(ev.type==='LOCATION_CAPTURE')await audit(entityId,user.id,'LOCATION_CAPTURED',ev.payload||{},a.id);results.push({state:'synced',assetId:a.id})}catch(e){results.push({state:'failed',error:String(e)})}}return json({results})}
  // Explicit first-administrator-only invitation; never elevate an arbitrary second signup.
  if(p==='/api/users/cofounder-invite'&&req.method==='POST'){
    if(user.role!=='System Administrator')return fail('FORBIDDEN',403);
    const b=await body(req),email=String(b.email||'').trim().toLowerCase();
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||email.length>254||
       email===String(user.email||'').toLowerCase())return fail('INVALID_COFOUNDER_EMAIL',400);
    const {count,error:countError}=await sb.from('users').select('id',{count:'exact',head:true}).eq('entity_id',entityId);
    if(countError)return fail('DATABASE_UNAVAILABLE',503);
    if(count!==1)return fail('COFOUNDER_SECOND_SEAT_UNAVAILABLE',409);
    const expiry=new Date(Date.now()+48*3600e3).toISOString();
    const {error:inviteError}=await sb.from('assetv_cofounder_invites').upsert({
      entity_id:entityId,email,invited_by:user.id,expires_at:expiry,accepted_at:null
    },{onConflict:'entity_id'});
    if(inviteError)return fail('COFOUNDER_INVITE_FAILED',500);
    const {error:mailError}=await sb.auth.signInWithOtp({email,options:{
      emailRedirectTo:ACTIVATE_URL+'?invite=user',shouldCreateUser:true
    }});
    if(mailError){
      console.error('cofounder mail',mailError.status||'PROVIDER_ERROR');
      return fail('COFOUNDER_VERIFICATION_EMAIL_FAILED',502);
    }
    await audit(entityId,user.id,'COFOUNDER_ADMIN_INVITED',{email,expiresAt:expiry});
    return json({ok:true,email,role:'Administrator',expiresAt:expiry},201);
  }
  // Invitations are email-verified. Never expose new users' temporary passwords to administrators.
  if(p==='/api/users/invite'&&req.method==='POST'){
    if(!['System Administrator','Administrator'].includes(user.role))return fail('FORBIDDEN',403);
    const b=await body(req),email=String(b.email||'').trim().toLowerCase();
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||email.length>254)return fail('INVALID_EMAIL',400);
    // An invitation that was created earlier is not a new seat.
    // Re-issue a verification link only for a pending user in this same tenant;
    // never change their role, password hash, or activation state.
    const {data:existing,error:existingLookupError}=await sb.from('users')
      .select('id,email,role,active,must_change_password')
      .eq('entity_id',entityId).ilike('email',email).maybeSingle();
    if(existingLookupError)return fail('INVITATION_LOOKUP_UNAVAILABLE',503);
    if(existing){
      if(!existing.active||!existing.must_change_password)return fail('USER_EXISTS',409);
      const {error:retryMailError}=await sb.auth.signInWithOtp({email:existing.email,options:{
        emailRedirectTo:ACTIVATE_URL+'?invite=user',shouldCreateUser:true
      }});
      if(retryMailError){
        console.error('user invitation retry mail',retryMailError.status||'PROVIDER_ERROR');
        await audit(entityId,user.id,'USER_INVITATION_EMAIL_FAILED',{invitedUserId:existing.id,email:existing.email,providerStatus:retryMailError.status||null,source:'invite_retry'});
        return fail('INVITATION_EMAIL_UNAVAILABLE',503);
      }
      await audit(entityId,user.id,'USER_INVITATION_RESENT',{invitedUserId:existing.id,email:existing.email,source:'invite_retry'});
      return json({user:{id:existing.id,email:existing.email,role:existing.role,active:existing.active},emailSent:true,resent:true,mustChangePassword:true});
    }
    // Server-owned role permissions: never trust permission arrays in invitation payloads.
    const invitedRole=String(b.role||'Field Verifier').trim();
    const {data:roleDef,error:roleError}=await sb.from('role_definitions')
      .select('name,permissions').eq('entity_id',entityId).eq('name',invitedRole).eq('active',true).maybeSingle();
    if(roleError)return fail('ROLE_LOOKUP_UNAVAILABLE',503);
    if(!roleDef)return fail('INVALID_ROLE',400);
    const temp=crypto.randomUUID().replaceAll('-','')+'Aa1!';
    const password_hash=await bcrypt.hash(temp,12);
    const {data:u,error}=await sb.from('users').insert({
      entity_id:entityId,email,display_name:b.displayName||email.split('@')[0],
      password_hash,role:invitedRole,permissions:invitedRole==='Viewer'?[...VIEWER_PERMISSIONS]:roleDef.permissions,
      must_change_password:true
    }).select('id,email,display_name,role,permissions,active').single();
    if(error){
      if(error.code==='23505')return fail('USER_EXISTS',409);
      if(error.code==='P0001'&&String(error.message||'').includes('ASSETV_TENDER_SEAT_LIMIT_REACHED'))return fail('TENDER_CONTRACT_USER_CAPACITY_REACHED',409);
      return fail('INVITE_FAILED',500);
    }
    const {error:mailError}=await sb.auth.signInWithOtp({email,options:{
      emailRedirectTo:ACTIVATE_URL+'?invite=user',shouldCreateUser:true
    }});
    if(mailError){
      console.error('user invitation mail',mailError.status||'PROVIDER_ERROR');
      await audit(entityId,user.id,'USER_INVITATION_EMAIL_FAILED',{invitedUserId:u.id,email,providerStatus:mailError.status||null});
      return fail('USER_CREATED_EMAIL_FAILED_RESEND_REQUIRED',502);
    }
    await audit(entityId,user.id,'USER_INVITED',{invitedUserId:u.id,email,role:u.role,emailRequested:true});
    return json({user:u,emailSent:true,mustChangePassword:true,temporaryPassword:'Activation email requested — no temporary password is needed. The user will choose their own password after verifying their email.'},201);
  }
  if(p==='/api/auth/change-password'&&req.method==='POST'){const b=await body(req);if(!(await bcrypt.compare(String(b.currentPassword||''),user.password_hash)))return fail('CURRENT_PASSWORD_INVALID',403);if(String(b.newPassword||'').length<12)return fail('PASSWORD_TOO_SHORT');await sb.from('users').update({password_hash:await bcrypt.hash(String(b.newPassword),12),must_change_password:false}).eq('id',user.id);await audit(entityId,user.id,'PASSWORD_CHANGED',{});return json({ok:true})}

  // ADMIN_CONSOLE_V2 — server-backed tenant administration.


  if(p==='/api/admin/overview'&&req.method==='GET'){
    if(!adminAllowed)return fail('FORBIDDEN',403);
    const now=new Date().toISOString();
    let [{data:entity},{data:users},{data:sessions},{count:pendingApprovals},{count:openExceptions},{data:auditRows},{data:roles},{data:settings},{data:integrations},{data:datasets},{data:imports},deptCount,locCount,classCount,gisRes]=await Promise.all([
      sb.from('entities').select('*').eq('id',entityId).single(),
      sb.from('users').select('id,email,display_name,role,permissions,active,must_change_password,created_at').eq('entity_id',entityId).order('display_name'),
      sb.from('sessions').select('id,user_id,created_at,expires_at').gt('expires_at',now).order('created_at',{ascending:false}),
      sb.from('approvals').select('id',{count:'exact',head:true}).eq('entity_id',entityId).eq('status','Pending'),
      sb.from('exceptions').select('id',{count:'exact',head:true}).eq('entity_id',entityId).neq('status','Resolved'),
      sb.from('audit_events').select('id,event_type,data,occurred_at,actor_id,asset_id').eq('entity_id',entityId).order('id',{ascending:false}).limit(20),
      sb.from('role_definitions').select('*').eq('entity_id',entityId).eq('active',true).order('name'),
      sb.from('admin_settings').select('*').eq('entity_id',entityId).maybeSingle(),
      sb.from('integration_connections').select('*').eq('entity_id',entityId).order('name'),
      sb.schema('gis').from('dataset_versions').select('*').order('id',{ascending:false}).limit(5),
      sb.schema('gis').from('import_runs').select('*').order('created_at',{ascending:false}).limit(5),
      sb.from('departments').select('id',{count:'exact',head:true}).eq('entity_id',entityId).eq('active',true),
      sb.from('locations').select('id',{count:'exact',head:true}).eq('entity_id',entityId).eq('active',true),
      sb.from('asset_classes').select('id',{count:'exact',head:true}).eq('entity_id',entityId).eq('active',true),
      sb.rpc('asset_v_gis_status')
    ]);
    if(!settings){
      const made=await sb.from('admin_settings').insert({entity_id:entityId,updated_by:user.id}).select('*').single();
      settings=made.data||null;
    }
    if(!(roles||[]).length){
      const defaults=[
        {entity_id:entityId,name:'System Administrator',description:'Full tenant administration and configuration.',permissions:['*'],system_role:true},
        {entity_id:entityId,name:'Asset Manager',description:'Manage asset register, verification and exceptions.',permissions:['assets.read','assets.write','verification.manage','exceptions.manage','reports.read'],system_role:true},
        {entity_id:entityId,name:'Supervisor / Approver',description:'Independent checker for governed workflows.',permissions:['assets.read','approvals.decide','exceptions.manage','reports.read'],system_role:true},
        {entity_id:entityId,name:'Field Verifier',description:'Field verification, evidence and location capture.',permissions:['assets.read','verification.capture','evidence.write','offline.sync'],system_role:true},
        {entity_id:entityId,name:'Finance',description:'Financial values, depreciation and reconciliation.',permissions:['assets.read','financial.manage','reconciliation.manage','reports.read'],system_role:true},
        {entity_id:entityId,name:'Internal Audit',description:'Read-only assurance, evidence and audit packs.',permissions:['assets.read','audit.read','evidence.read','reports.read'],system_role:true},
        {entity_id:entityId,name:'Executive',description:'Read-only command centre and reports.',permissions:['dashboard.read','reports.read'],system_role:true},
        {entity_id:entityId,name:'Viewer',description:'View road registers, GIS, assessments, evidence and reports without changing data.',permissions:[...VIEWER_PERMISSIONS],system_role:true}
      ];
      const seeded=await sb.from('role_definitions').insert(defaults).select('*');
      roles=seeded.data||[];
    }
    const activeSessions=(sessions||[]).filter((s:any)=>(users||[]).some((u:any)=>u.id===s.user_id));
    const mustChange=(users||[]).filter((u:any)=>u.must_change_password).length;
    const privileged=(users||[]).filter((u:any)=>/Administrator|Approver/i.test(String(u.role||''))&&u.active).length;
    return json({
      entity,users:users||[],roles:roles||[],settings,integrations:integrations||[],
      recentAudit:auditRows||[],datasets:datasets||[],imports:imports||[],
      counts:{
        users:(users||[]).length,
        activeUsers:(users||[]).filter((u:any)=>u.active).length,
        activeSessions:activeSessions.length,
        mustChangePassword:mustChange,
        privilegedUsers:privileged,
        pendingApprovals:pendingApprovals||0,
        openExceptions:openExceptions||0,
        departments:deptCount.count||0,
        locations:locCount.count||0,
        assetClasses:classCount.count||0
      },
      gis:gisRes.data||{}
    });
  }

  if(p==='/api/admin/entity'&&req.method==='GET'){
    if(!adminAllowed)return fail('FORBIDDEN',403);
    const {data:e}=await sb.from('entities').select('*').eq('id',entityId).single();
    return json(e);
  }
  // ADMIN_ENTITY_PATCH_V2
  if(p==='/api/admin/entity'&&req.method==='PATCH'){
    if(!adminAllowed)return fail('FORBIDDEN',403);
    const b=await body(req);
    const patch:any={};
    if(b.name!==undefined){
      const name=String(b.name||'').trim();
      if(!name)return fail('ENTITY_NAME_REQUIRED',400);
      patch.name=name;
    }
    if(b.entityType!==undefined)patch.entity_type=clean(b.entityType);
    if(b.governanceProfile!==undefined)patch.governance_profile=clean(b.governanceProfile);
    patch.updated_at=new Date().toISOString();
    const {data:e,error}=await sb.from('entities').update(patch).eq('id',entityId).select('*').single();
    if(error)return fail('ENTITY_UPDATE_FAILED',500);
    await audit(entityId,user.id,'ADMIN_ENTITY_UPDATED',{changes:b});
    return json(e);
  }

  if(p==='/api/admin/users'&&req.method==='GET'){
    if(!adminAllowed)return fail('FORBIDDEN',403);
    const now=new Date().toISOString();
    const [{data:xs},{data:ss}]=await Promise.all([
      sb.from('users').select('id,email,display_name,role,permissions,active,must_change_password,created_at').eq('entity_id',entityId).order('display_name'),
      sb.from('sessions').select('id,user_id,created_at,expires_at').gt('expires_at',now).order('created_at',{ascending:false})
    ]);
    return json({items:(xs||[]).map((u:any)=>{
      const us=(ss||[]).filter((s:any)=>s.user_id===u.id);
      return {...u,active_sessions:us.length,last_session_at:us[0]?.created_at||null};
    })});
  }

  // ADMIN_USER_PATCH_V2
  m=p.match(/^\/api\/admin\/users\/([^/]+)$/);
  if(m&&req.method==='PATCH'){
    if(!adminAllowed)return fail('FORBIDDEN',403);
    const targetId=m[1];
    const b=await body(req);
    const {data:target}=await sb.from('users')
      .select('id,email,display_name,role,permissions,active')
      .eq('id',targetId).eq('entity_id',entityId).maybeSingle();
    if(!target)return fail('NOT_FOUND',404);

    if(targetId===user.id && b.active===false)return fail('SELF_SUSPENSION_BLOCKED',409);

    const nextRole=b.role!==undefined?String(b.role||'').trim():target.role;
    const nextActive=b.active!==undefined?!!b.active:!!target.active;
    const isAdminRole=(r:any)=>['System Administrator','Administrator'].includes(String(r||''));

    if(isAdminRole(target.role) && (!isAdminRole(nextRole) || !nextActive)){
      const {data:admins}=await sb.from('users')
        .select('id,role,active')
        .eq('entity_id',entityId).eq('active',true)
        .in('role',['System Administrator','Administrator']);
      const other=(admins||[]).filter((x:any)=>x.id!==targetId);
      if(other.length===0)return fail('LAST_ADMIN_REQUIRED',409);
    }

    let assignedPermissions:any[]|null=null;
    if(b.role!==undefined){
      const {data:roleDef,error:roleError}=await sb.from('role_definitions')
        .select('name,permissions').eq('entity_id',entityId).eq('name',nextRole).eq('active',true).maybeSingle();
      if(roleError)return fail('ROLE_LOOKUP_UNAVAILABLE',503);
      const builtins=['System Administrator','Administrator','Asset Manager','Supervisor / Approver','Field Verifier','Finance','Internal Audit','Executive','Viewer'];
      if(!roleDef&&!builtins.includes(nextRole))return fail('INVALID_ROLE',400);
      assignedPermissions=nextRole==='Viewer'?[...VIEWER_PERMISSIONS]:
        (roleDef?.permissions||(['System Administrator','Administrator'].includes(nextRole)?['*']:[]));
    }
    // Role changes replace inherited privileges, preventing stale admin privileges.
    if(b.permissions!==undefined)return fail('PERMISSIONS_MANAGED_BY_ROLE',403);

    const patch:any={};
    if(b.active!==undefined)patch.active=nextActive;
    if(b.role!==undefined){patch.role=nextRole;patch.permissions=assignedPermissions;}
    if(b.displayName!==undefined)patch.display_name=String(b.displayName||'').trim();
    if(!Object.keys(patch).length)return fail('NO_CHANGES',400);

    const {data:updated,error}=await sb.from('users').update(patch)
      .eq('id',targetId).eq('entity_id',entityId)
      .select('id,email,display_name,role,permissions,active,must_change_password,created_at').single();
    if(error)return fail('USER_UPDATE_FAILED',500);

    if(b.active===false)await sb.from('sessions').delete().eq('user_id',targetId);
    await audit(entityId,user.id,'ADMIN_USER_UPDATED',{
      targetUserId:targetId,targetEmail:target.email,changes:b
    });
    return json(updated);
  }

  m=p.match(/^\/api\/admin\/users\/([^/]+)\/revoke-sessions$/);
  if(m&&req.method==='POST'){
    if(!adminAllowed)return fail('FORBIDDEN',403);
    if(m[1]===user.id)return fail('SELF_SESSION_REVOCATION_BLOCKED',409);
    const {data:target}=await sb.from('users').select('id,email').eq('id',m[1]).eq('entity_id',entityId).maybeSingle();
    if(!target)return fail('NOT_FOUND',404);
    await sb.from('sessions').delete().eq('user_id',target.id);
    await audit(entityId,user.id,'ADMIN_USER_SESSIONS_REVOKED',{targetUserId:target.id,targetEmail:target.email});
    return json({ok:true});
  }

  if(p==='/api/admin/roles'&&req.method==='GET'){
    if(!adminAllowed)return fail('FORBIDDEN',403);
    const {data}=await sb.from('role_definitions').select('*').eq('entity_id',entityId).order('name');
    return json({items:data||[]});
  }

  if(p==='/api/admin/roles'&&req.method==='POST'){
    if(!adminAllowed)return fail('FORBIDDEN',403);
    const b=await body(req);
    if(!String(b.name||'').trim())return fail('ROLE_NAME_REQUIRED');
    if(String(b.name).trim().toLowerCase()==='viewer')return fail('VIEWER_ROLE_RESERVED',409);
    const {data:r,error}=await sb.from('role_definitions').insert({
      entity_id:entityId,name:String(b.name).trim(),description:clean(b.description),
      permissions:Array.isArray(b.permissions)?b.permissions:[],system_role:false,active:true
    }).select('*').single();
    if(error){if(error.code==='23505')return fail('ROLE_EXISTS',409);return fail('ROLE_CREATE_FAILED',500)}
    await audit(entityId,user.id,'ADMIN_ROLE_CREATED',{roleId:r.id,name:r.name,permissions:r.permissions});
    return json(r,201);
  }

  m=p.match(/^\/api\/admin\/roles\/([^/]+)$/);
  if(m&&req.method==='PATCH'){
    if(!adminAllowed)return fail('FORBIDDEN',403);
    const b=await body(req);
    const {data:old}=await sb.from('role_definitions').select('*').eq('id',m[1]).eq('entity_id',entityId).maybeSingle();
    if(!old)return fail('NOT_FOUND',404);
    if(String(old.name).trim().toLowerCase()==='viewer' &&
       (b.permissions!==undefined||b.active===false||b.name!==undefined))
      return fail('VIEWER_ROLE_PROTECTED',403);
    const patch:any={updated_at:new Date().toISOString()};
    if(b.description!==undefined)patch.description=b.description;
    if(b.permissions!==undefined)patch.permissions=Array.isArray(b.permissions)?b.permissions:[];
    if(b.active!==undefined)patch.active=!!b.active;
    if(b.name!==undefined&&!old.system_role)patch.name=String(b.name).trim();
    const {data:r}=await sb.from('role_definitions').update(patch).eq('id',old.id).select('*').single();
    await audit(entityId,user.id,'ADMIN_ROLE_UPDATED',{roleId:r.id,changes:b});
    return json(r);
  }

  m=p.match(/^\/api\/admin\/settings\/(security|workflow|verification|financial|notifications|retention|gis|support)$/);
  if(m&&req.method==='GET'){
    if(!adminAllowed)return fail('FORBIDDEN',403);
    let {data:s}=await sb.from('admin_settings').select('*').eq('entity_id',entityId).maybeSingle();
    if(!s){const made=await sb.from('admin_settings').insert({entity_id:entityId,updated_by:user.id}).select('*').single();s=made.data}
    return json({section:m[1],value:s?.[m[1]]||{}});
  }
  if(m&&req.method==='PATCH'){
    if(!adminAllowed)return fail('FORBIDDEN',403);
    const section=m[1];const b=await body(req);
    let {data:s}=await sb.from('admin_settings').select('*').eq('entity_id',entityId).maybeSingle();
    if(!s){const made=await sb.from('admin_settings').insert({entity_id:entityId,updated_by:user.id}).select('*').single();s=made.data}
    const current=s?.[section]||{};
    const value={...current,...(b||{})};
    const patch:any={[section]:value,updated_by:user.id,updated_at:new Date().toISOString()};
    const {data:r}=await sb.from('admin_settings').update(patch).eq('entity_id',entityId).select('*').single();
    await audit(entityId,user.id,'ADMIN_SETTING_UPDATED',{section,changes:b});
    return json({section,value:r?.[section]||value});
  }

  if(p==='/api/admin/gis'&&req.method==='GET'){
    if(!adminAllowed)return fail('FORBIDDEN',403);
    const [status,datasets,imports]=await Promise.all([
      sb.rpc('asset_v_gis_status'),
      sb.schema('gis').from('dataset_versions').select('*').order('id',{ascending:false}).limit(10),
      sb.schema('gis').from('import_runs').select('*').order('created_at',{ascending:false}).limit(10)
    ]);
    return json({status:status.data||{},datasets:datasets.data||[],imports:imports.data||[]});
  }

  if(p==='/api/admin/integrations'&&req.method==='GET'){
    if(!adminAllowed)return fail('FORBIDDEN',403);
    const {data}=await sb.from('integration_connections').select('*').eq('entity_id',entityId).order('name');
    return json({items:(data||[]).map((x:any)=>({...x,secretConfigured:!!x.config?.secretName}))});
  }
  if(p==='/api/admin/integrations'&&req.method==='POST'){
    if(!adminAllowed)return fail('FORBIDDEN',403);
    const b=await body(req);if(!b.name||!b.kind)return fail('NAME_AND_KIND_REQUIRED');
    let norm:any;try{norm=normalizeIntegrationInput(b)}catch(e){return fail(String((e as any)?.message||e),400)}
    const cfg:any=norm.cfg;
    const {data:created,error}=await sb.from('integration_connections').insert({entity_id:entityId,name:String(b.name).trim(),kind:String(b.kind).trim(),status:norm.status,endpoint:clean(norm.endpoint),config:cfg,created_by:user.id}).select('*').single();
    if(error||!created)return fail('INTEGRATION_CREATE_FAILED',500);
    let final=created;
    if(b.secret){
      const secretName='asset_v_integration_'+String(entityId).replace(/-/g,'_')+'_'+String(created.id).replace(/-/g,'_');
      const stored=await sb.rpc('asset_v_set_vault_secret',{p_name:secretName,p_secret:String(b.secret),p_description:'Asset V '+String(b.kind)+' integration credential'});
      if(stored.error){await sb.from('integration_connections').delete().eq('id',created.id);return fail('INTEGRATION_SECRET_STORE_FAILED',500)}
      cfg.secretName=secretName;const updated=await sb.from('integration_connections').update({config:cfg,updated_at:new Date().toISOString()}).eq('id',created.id).select('*').single();if(updated.data)final=updated.data;
    }
    await audit(entityId,user.id,'ADMIN_INTEGRATION_CREATED',{integrationId:final.id,name:final.name,kind:final.kind,endpoint:final.endpoint,authType:cfg.authType||'none',secretConfigured:!!cfg.secretName});
    return json({...final,secretConfigured:!!cfg.secretName},201);
  }
  m=p.match(/^\/api\/admin\/integrations\/([^/]+)$/);
  if(m&&req.method==='PATCH'){
    if(!adminAllowed)return fail('FORBIDDEN',403);
    const b=await body(req);const {data:old}=await sb.from('integration_connections').select('*').eq('id',m[1]).eq('entity_id',entityId).maybeSingle();if(!old)return fail('NOT_FOUND',404);
    let norm:any;try{norm=normalizeIntegrationInput(b,old)}catch(e){return fail(String((e as any)?.message||e),400)}
    const cfg:any=norm.cfg;
    if(b.secret){
      const secretName=String(cfg.secretName||('asset_v_integration_'+String(entityId).replace(/-/g,'_')+'_'+String(old.id).replace(/-/g,'_')));
      const stored=await sb.rpc('asset_v_set_vault_secret',{p_name:secretName,p_secret:String(b.secret),p_description:'Asset V '+String(b.kind||old.kind)+' integration credential'});if(stored.error)return fail('INTEGRATION_SECRET_STORE_FAILED',500);cfg.secretName=secretName;
    }
    const patch:any={config:cfg,status:norm.status,endpoint:clean(norm.endpoint),updated_at:new Date().toISOString()};for(const [k,v] of [['name','name'],['kind','kind']] as any)if(b[k]!==undefined)patch[v]=b[k];
    const {data:r}=await sb.from('integration_connections').update(patch).eq('id',old.id).select('*').single();
    await audit(entityId,user.id,'ADMIN_INTEGRATION_UPDATED',{integrationId:r.id,changes:{name:b.name,kind:b.kind,status:b.status,endpoint:b.endpoint,authType:b.authType,method:b.method,timeoutMs:b.timeoutMs,secretUpdated:!!b.secret}});
    return json({...r,secretConfigured:!!cfg.secretName});
  }

  m=p.match(/^\/api\/admin\/integrations\/([^/]+)\/test$/);
  if(m&&req.method==='POST'){
    if(!adminAllowed)return fail('FORBIDDEN',403);
    const {data:conn}=await sb.from('integration_connections').select('*').eq('id',m[1]).eq('entity_id',entityId).maybeSingle();if(!conn)return fail('NOT_FOUND',404);
    try{
      const probeRequest=await body(req);const probe=await probeRiskGridConnection(conn),now=new Date().toISOString();
      await sb.from('integration_connections').update({status:'Connected',last_checked_at:now,last_success_at:now,last_error:null,updated_at:now}).eq('id',conn.id);
      const stagedQueued=probeRequest.probeOnly===true?0:String(conn.kind||'').toLowerCase()==='rrams'?await queueStagedRiskGridCaptures(entityId,conn.id):0;
      await audit(entityId,user.id,'ADMIN_INTEGRATION_TEST_SUCCEEDED',{integrationId:conn.id,kind:conn.kind,endpoint:conn.endpoint,httpStatus:probe.status,stagedQueued});
      return json({ok:true,status:'Connected',service:probe.payload?.service||'RiskGrid RRAMS',workspaceId:probe.payload?.workspaceId||null,stagedQueued});
    }catch(e){
      const message=String((e as any)?.message||e).slice(0,1000),now=new Date().toISOString();
      await sb.from('integration_connections').update({last_checked_at:now,last_error:message,updated_at:now}).eq('id',conn.id);
      await audit(entityId,user.id,'ADMIN_INTEGRATION_TEST_FAILED',{integrationId:conn.id,kind:conn.kind,endpoint:conn.endpoint,error:message});
      return fail(message,502);
    }
  }

  if(p==='/api/admin/system-health'&&req.method==='GET'){
    if(!adminAllowed)return fail('FORBIDDEN',403);
    const now=new Date().toISOString();
    const [assetCount,userCount,sessionCount,auditCount,domainCaptureCount,pendingDeliveryCount,gisStatus,bucket]=await Promise.all([
      sb.from('assets').select('id',{count:'exact',head:true}).eq('entity_id',entityId),
      sb.from('users').select('id',{count:'exact',head:true}).eq('entity_id',entityId),
      sb.from('sessions').select('id',{count:'exact',head:true}).gt('expires_at',now),
      sb.from('audit_events').select('id',{count:'exact',head:true}).eq('entity_id',entityId),
      sb.from('domain_captures').select('id',{count:'exact',head:true}).eq('entity_id',entityId),
      sb.from('integration_deliveries').select('id',{count:'exact',head:true}).eq('entity_id',entityId).in('status',['Pending','Delivering','Failed']),
      sb.rpc('asset_v_gis_status'),
      sb.storage.getBucket(BUCKET)
    ]);
    return json({
      api:{status:'Operational',runtime:'Supabase Edge'},
      database:{status:'Operational',assets:assetCount.count||0,users:userCount.count||0,activeSessions:sessionCount.count||0,auditEvents:auditCount.count||0,domainCaptures:domainCaptureCount.count||0,pendingIntegrationDeliveries:pendingDeliveryCount.count||0},
      storage:{status:bucket.error?'Attention':'Operational',bucket:BUCKET,error:bucket.error?.message||null},
      gis:{status:'Operational',...(gisStatus.data||{})},
      checkedAt:new Date().toISOString()
    });
  }

  m=p.match(/^\/api\/admin\/reference-data\/(departments|locations|assetClasses)\/([^/]+)$/);
  if(m&&req.method==='PATCH'){
    if(!adminAllowed)return fail('FORBIDDEN',403);
    const table:any={departments:'departments',locations:'locations',assetClasses:'asset_classes'}[m[1]];
    const b=await body(req);const patch:any={};
    if(b.name!==undefined)patch.name=String(b.name).trim();
    if(b.code!==undefined)patch.code=clean(b.code);
    if(b.active!==undefined)patch.active=!!b.active;
    if(m[1]==='locations'){
      if(b.latitude!==undefined)patch.latitude=b.latitude===null?null:Number(b.latitude);
      if(b.longitude!==undefined)patch.longitude=b.longitude===null?null:Number(b.longitude);
    }
    if(m[1]==='assetClasses'&&(b.assetNature!==undefined||b.captureProfile!==undefined)){const prof=normalizeAssetProfile(b.name||'',b.captureProfile,b.assetNature);patch.asset_nature=prof.assetNature;patch.capture_profile=prof.captureProfile}
    const {data:r}=await sb.from(table).update(patch).eq('id',m[2]).eq('entity_id',entityId).select('*').maybeSingle();
    if(!r)return fail('NOT_FOUND',404);
    await audit(entityId,user.id,'ADMIN_REFERENCE_UPDATED',{kind:m[1],id:r.id,changes:b});
    return json(r);
  }

  if(p==='/api/admin/reference-data'){const [d,l,c]=await Promise.all([sb.from('departments').select('*').eq('entity_id',entityId).order('name'),sb.from('locations').select('*').eq('entity_id',entityId).order('name'),sb.from('asset_classes').select('*').eq('entity_id',entityId).order('name')]);return json({departments:d.data||[],locations:l.data||[],assetClasses:c.data||[]})}
  m=p.match(/^\/api\/admin\/reference-data\/(departments|locations|assetClasses)$/);if(m&&req.method==='POST'){if(!['System Administrator','Administrator'].includes(user.role))return fail('FORBIDDEN',403);const b=await body(req);const table:any={departments:'departments',locations:'locations',assetClasses:'asset_classes'}[m[1]];const insert:any={entity_id:entityId,name:b.name,code:clean(b.code)};if(m[1]==='assetClasses'){const prof=normalizeAssetProfile(b.name,b.captureProfile,b.assetNature);insert.asset_nature=prof.assetNature;insert.capture_profile=prof.captureProfile}const {data:r,error}=await sb.from(table).insert(insert).select('*').single();if(error)return fail('REFERENCE_CREATE_FAILED',500);return json(r,201)}
  if(p==='/api/admin/entity'&&req.method==='PATCH'){if(!['System Administrator','Administrator'].includes(user.role))return fail('FORBIDDEN',403);const b=await body(req);const patch:any={};if(b.name)patch.name=b.name;if(b.entityType)patch.entity_type=b.entityType;if(b.governanceProfile!==undefined)patch.governance_profile=b.governanceProfile;if(b.settings!==undefined)patch.settings=b.settings;const {data:e}=await sb.from('entities').update(patch).eq('id',entityId).select('*').single();await audit(entityId,user.id,'ENTITY_PROFILE_UPDATED',{name:b.name,entityType:b.entityType});return json(e)}
  if(p==='/api/admin/users'){if(!['System Administrator','Administrator'].includes(user.role))return fail('FORBIDDEN',403);const {data}=await sb.from('users').select('id,email,display_name,role,permissions,active,created_at').eq('entity_id',entityId).order('display_name');return json({items:data||[]})}
  m=p.match(/^\/api\/admin\/users\/([^/]+)$/);if(m&&req.method==='PATCH'){if(!['System Administrator','Administrator'].includes(user.role))return fail('FORBIDDEN',403);const b=await body(req);const patch:any={};if(b.role!==undefined)patch.role=b.role;if(b.active!==undefined)patch.active=b.active;const {data:r}=await sb.from('users').update(patch).eq('id',m[1]).eq('entity_id',entityId).select('id,email,display_name,role,permissions,active').maybeSingle();if(!r)return fail('NOT_FOUND',404);return json(r)}
  // Retire old unreviewed asset-register writes. Kept unreachable below for historical review/tests.
  if(req.method==='POST'&&(p==='/api/imports'||(p.startsWith('/api/imports/')&&(p.endsWith('/rows')||p.endsWith('/commit'))))) return fail('LEGACY_REGISTER_IMPORT_DISABLED_USE_ROADS_BULK_IMPORT',410);
  if(p==='/api/imports'&&req.method==='POST'){const b=await body(req);const {data:r}=await sb.from('import_jobs').insert({entity_id:entityId,kind:b.kind||'AssetRegister',file_name:clean(b.fileName),mapping:b.mapping||{},created_by:user.id}).select('*').single();return json(r,201)}
  m=p.match(/^\/api\/imports\/([^/]+)\/rows$/);if(m&&req.method==='POST'){const b=await body(req);const {data:job}=await sb.from('import_jobs').select('*').eq('id',m[1]).eq('entity_id',entityId).maybeSingle();if(!job)return fail('NOT_FOUND',404);let accepted=0;for(const row of b.rows||[]){const {data:old}=row.assetTag?await sb.from('assets').select('id').eq('entity_id',entityId).eq('asset_tag',row.assetTag).maybeSingle():{data:null};await sb.from('import_rows').insert({job_id:job.id,row_no:++accepted,data:row,classification:old?'Proposed update':'New candidate'})}return json({accepted})}
  m=p.match(/^\/api\/imports\/([^/]+)\/commit$/);if(m&&req.method==='POST'){const {data:job}=await sb.from('import_jobs').select('*').eq('id',m[1]).eq('entity_id',entityId).maybeSingle();if(!job)return fail('NOT_FOUND',404);if(job.status==='Committed')return fail('ALREADY_COMMITTED',409);const {data:rows}=await sb.from('import_rows').select('*').eq('job_id',job.id).order('row_no');
    if((rows||[]).some((r:any)=>{const d=r.data||{};return !inRoadScope(normalizeAssetProfile(d.assetClass||d.name,d.captureProfile,d.assetNature).captureProfile)}))return fail('ROAD_INFRASTRUCTURE_ONLY',422);
    let created=0,updated=0;for(const r of rows||[]){const d=r.data||{};const {data:old}=await sb.from('assets').select('*').eq('entity_id',entityId).eq('asset_tag',d.assetTag).maybeSingle();const cls=await assetClassId(entityId,d.assetClass,d.assetClassId,d.captureProfile,d.assetNature),prof=normalizeAssetProfile(d.assetClass||cls?.name,d.captureProfile||cls?.capture_profile,d.assetNature||cls?.asset_nature),asset_class_id=cls?.id||null,department_id=await refId('departments',entityId,d.department),location_id=await refId('locations',entityId,d.location);if(old){await sb.from('assets').update({name:d.name||old.name,serial_number:d.serialNumber||old.serial_number,current_custodian_name:d.custodian||old.current_custodian_name,carrying_value:d.carryingValue??old.carrying_value,asset_class_id,department_id,location_id,asset_nature:prof.assetNature,capture_profile:prof.captureProfile,domain_metadata:d.domainMetadata||old.domain_metadata||{},revision:Number(old.revision||0)+1,updated_at:new Date().toISOString()}).eq('id',old.id);updated++}else{await sb.from('assets').insert({entity_id:entityId,asset_tag:d.assetTag,name:d.name||'Imported asset',serial_number:clean(d.serialNumber),asset_class_id,department_id,location_id,current_custodian_name:clean(d.custodian),asset_nature:prof.assetNature,capture_profile:prof.captureProfile,domain_metadata:d.domainMetadata||{},carrying_value:Number(d.carryingValue||0)});created++}}await sb.from('import_jobs').update({status:'Committed',committed_at:new Date().toISOString()}).eq('id',job.id);await sb.from('reconciliation_runs').insert({entity_id:entityId,name:job.file_name||'Asset register import',status:'Committed',summary:{created,updated},created_by:user.id,committed_at:new Date().toISOString()});await audit(entityId,user.id,'IMPORT_COMMITTED',{jobId:job.id,created,updated});return json({created,updated})}
  if(p==='/api/audit/events'){const {data}=await sb.from('audit_events').select('*').eq('entity_id',entityId).order('id',{ascending:false}).limit(500);return json({items:data||[]})}
  if(p==='/api/audit/verify-chain'){const {data:rows}=await sb.from('audit_events').select('*').eq('entity_id',entityId).order('id');let prev='';let valid=true,badId=null;for(const r of rows||[]){const calc=await sha(JSON.stringify(canonical({entityId:r.entity_id,assetId:r.asset_id,actorId:r.actor_id,type:r.event_type,data:r.data,prevHash:r.prev_hash||'',occurredAt:new Date(r.occurred_at).toISOString()})));if(r.prev_hash!==prev||r.event_hash!==calc){valid=false;badId=r.id;break}prev=r.event_hash}return json({valid,count:(rows||[]).length,badId,lastHash:prev||null})}
  const boundedAuditPack=await auditPack(req,p,entityId,user,{sb,body,json,fail,sha,canonical,audit});if(boundedAuditPack)return boundedAuditPack;
  if(p==='/api/gis/status')return json({admin_areas:0,roads:0,buildings:0,places:0,addresses:0,pois:0});
  if(p==='/api/gis/search'){const q=String(url.searchParams.get('q')||'').trim();if(!q)return json({items:[]});const assets=(await sb.from('assets').select('id,asset_tag,name').eq('entity_id',entityId).or(`asset_tag.ilike.%${q.replaceAll(',','')}%,name.ilike.%${q.replaceAll(',','')}%`).limit(20)).data||[];return json({items:assets.map((a:any)=>({kind:'asset',id:a.id,name:`${a.asset_tag} · ${a.name}`,subtype:'asset',latitude:null,longitude:null}))})}
  if(p==='/api/gis/admin-area')return json({items:[]});
  if(p.match(/^\/api\/gis\/tiles\//)){return new Response(new Uint8Array(),{status:200,headers:{...cors,'Content-Type':'application/vnd.mapbox-vector-tile','Cache-Control':'private, max-age=300'}})}
  m=p.match(/^\/api\/gis\/imagery\/(\d+)\/(\d+)\/(\d+)\.jpg$/);if(m){const upstream=`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${m[1]}/${m[3]}/${m[2]}`;const r=await fetch(upstream);if(!r.ok)return fail('IMAGERY_UPSTREAM_FAILED',502);return new Response(await r.arrayBuffer(),{status:200,headers:{...cors,'Content-Type':r.headers.get('content-type')||'image/jpeg','Cache-Control':'private, max-age=1800'}})}
  return fail('NOT_FOUND',404);
});