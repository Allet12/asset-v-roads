/* Read-only, selection-scoped TMH 9 field/value history.
 * The saved assessment is authoritative for observations. A current-register fallback
 * is explicitly labelled and never represented as a historical snapshot or a VCI. */
import {ITEMS,CHOICES} from './tmh9-catalog.mjs';

const SPECIAL_FIELD_LABELS=Object.freeze({"BLK_BROKEN":"Spalled, cracked or broken blocks","BLK_INTEGRITY":"Block surface integrity / durability","BLK_JOINT_SAND":"Loss of jointing sand / loose blocks","BLK_EDGE_RESTRAINT":"Edge restraint / anchor beam damage","BLK_RUTTING":"Rutting","BLK_POTHOLES":"Potholes / patching / reinstatements","BLK_UNDULATION":"Undulations / shoving","BLK_ROUGHNESS":"Roughness / riding quality","BLK_SKID":"Skid resistance","BLK_DRAINAGE_SURF":"Surface drainage","BLK_DRAINAGE_SIDE":"Side drainage","BLK_SHOULDERS":"Shoulder condition","BLK_EDGE_CONDITION":"Edge condition","BLK_OVERALL":"Overall block pavement condition","CON_RANDOM_CRACK":"Random cracking","CON_TRANS_CRACK":"Transverse cracking","CON_LONG_CRACK":"Longitudinal cracking","CON_CORNER_CRACK":"Corner cracking (jointed slabs)","CON_CLUSTER_CRACK":"Cluster cracking (reinforced)","CON_PUMPING":"Pumping","CON_JOINT_SEAL":"Joint seal condition","CON_FAULTING":"Faulting at joints and cracks","CON_UNDULATION":"Undulations / settlement","CON_PUNCHOUT":"Punch-outs (reinforced)","CON_SHATTERED":"Shattered slabs","CON_PATCHING":"Patching","CON_TEXTURE":"Surface macrotexture","CON_ROUGHNESS":"Roughness / riding quality","CON_SKID":"Skid resistance","CON_DRAINAGE":"Surface drainage","CON_SHOULDERS":"Unpaved shoulder condition","CON_OVERALL":"Overall concrete pavement condition"});
const SPECIAL_DETAIL_LABELS=Object.freeze({blockShapeCode:'Block shape / interlock',blockLayPattern:'Block laying pattern',blockChamfer:'Block chamfer',blockThicknessMm:'Block thickness (mm)',concreteType:'Concrete construction type'});
const present=v=>v!==null&&v!==undefined&&v!=='';
const shown=v=>present(v)?String(v):'Not recorded';
const selected=(...values)=>values.find(present);
const numeric=v=>present(v)&&Number.isFinite(Number(v))?Number(v):null;
const coded=(allowed,...values)=>{const found=values.find(v=>allowed.includes(String(v??'')));return found??null};
const shownContext=(key,value)=>{
 if(key==='gradientClass')return ({F:'Flat',M:'Medium',S:'Steep'})[value]||shown(value);
 if(key==='terrainClass')return ({F:'Flat',R:'Rolling',M:'Mountainous'})[value]||shown(value);
 if(key==='trafficClass')return ({VL:'Very low',L:'Low',M:'Medium',H:'High',VH:'Very high'})[value]||shown(value);
 return shown(value);
};
export const ROAD_CONTEXT_LABELS=Object.freeze([
 ['roadName','Road name'],['lengthKm','Length (km)'],['roadWidthM','Road / travelled-way width (m)'],
 ['gradientClass','Gradient class'],['longitudinalSlopePercent','Longitudinal slope / grade (%)'],
 ['crossfallPercent','Crossfall / transverse slope (%)'],['terrainClass','Terrain classification'],
 ['laneCount','Traffic lanes'],['shoulderLeftWidthM','Left shoulder width (m)'],
 ['shoulderRightWidthM','Right shoulder width (m)'],
 ['rcamClass','RCAM class'],['routeClass','TMH 9 route class'],['trafficClass','Traffic class'],
 ['municipality','Municipality'],['town','Town'],
 ['suburb','Suburb / village'],['ward','Ward'],['speedLimitKmh','Speed limit (km/h)']
]);
export const ROAD_CONTEXT_KEYS=Object.freeze([...ROAD_CONTEXT_LABELS.map(([key])=>key),'startPhotoIndex','endPhotoIndex','dustinessDegree']);
const asRecord=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
export function currentRoadContext(asset){
 const m=asRecord(asset?.domainMetadata||asset?.raw?.domain_metadata);
 return {
  roadName:selected(asset?.name,asset?.raw?.name),
  lengthKm:numeric(selected(m.lengthKm,m.length_km,m.segmentLengthKm)),
  roadWidthM:numeric(selected(m.widthM,m.roadWidthM,m.roadWidth,m.width_m)),
  gradientClass:coded(['F','M','S'],m.gradientClass,m.gradient),
  longitudinalSlopePercent:numeric(selected(m.longitudinalSlopePercent,m.longitudinalGradePct,m.slopePercent)),
  crossfallPercent:numeric(selected(m.crossfallPercent,m.crossfallPct,m.crossSlopePercent)),
  terrainClass:coded(['F','R','M'],m.terrainClass,m.terrClass),
  laneCount:numeric(selected(m.laneCount,m.noLanes,m.numberOfLanes)),
  shoulderLeftWidthM:numeric(selected(m.shoulderLeftWidthM,m.leftShoulderWidthM)),
  shoulderRightWidthM:numeric(selected(m.shoulderRightWidthM,m.rightShoulderWidthM)),
  rcamClass:selected(m.rcamClass,m.functionalClass,m.rcam_class),
  routeClass:coded(['1','2','3','4','5'],m.routeClass,m.tmh9RouteClass),
  trafficClass:coded(['VL','L','M','H','VH'],m.trafficClass,m.trafficCategory),
  municipality:m.municipality,
  town:selected(m.town,m.locality,m.townName),
  suburb:selected(m.suburb,m.village,m.suburbName),
  ward:m.ward,
  speedLimitKmh:numeric(selected(m.speedLimitKmh,m.speedLimit,m.speed_limit))
 };
}
export function validateRoadContext(raw){
 if(raw===undefined)return [];
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return ['INVALID_ROAD_CONTEXT'];
 const known=new Set(ROAD_CONTEXT_KEYS);
 const errors=[];
 for(const [key,value] of Object.entries(raw)){
  if(!known.has(key)){errors.push('UNSUPPORTED_ROAD_CONTEXT_FIELD');continue;}
  if(value===null)continue;
  if(['startPhotoIndex','endPhotoIndex'].includes(key)){
   if(!Number.isInteger(value)||value<0||value>30)errors.push('INVALID_ROAD_PHOTO_INDEX');
  }else if(key==='dustinessDegree'){
   if(!Number.isInteger(value)||value<1||value>5)errors.push('INVALID_DUSTINESS_DEGREE');
  }else if(key==='laneCount'){
   if(!Number.isInteger(value)||value<1||value>20)errors.push('INVALID_ROAD_CONTEXT_NUMBER');
  }else if(key==='routeClass'||key==='trafficClass'){
   if(!(key==='routeClass'?['1','2','3','4','5']:['VL','L','M','H','VH']).includes(value))errors.push('INVALID_ROAD_CONTEXT_TEXT');
  }else if(key==='gradientClass'||key==='terrainClass'){
   if(!((key==='gradientClass'?['F','M','S']:['F','R','M']).includes(value)))errors.push('INVALID_ROAD_CONTEXT_TEXT');
  }else if(['lengthKm','roadWidthM','speedLimitKmh','longitudinalSlopePercent','crossfallPercent','shoulderLeftWidthM','shoulderRightWidthM'].includes(key)){
   const min=key==='longitudinalSlopePercent'?-100:0;
   const max=({lengthKm:1000,roadWidthM:100,speedLimitKmh:160,longitudinalSlopePercent:100,crossfallPercent:30,shoulderLeftWidthM:30,shoulderRightWidthM:30})[key];
   if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max)
    errors.push('INVALID_ROAD_CONTEXT_NUMBER');
  }else if(typeof value!=='string'||value.length>160||/[\x00-\x1f\x7f]/.test(value))
   errors.push('INVALID_ROAD_CONTEXT_TEXT');
 }
 return errors;
}
export function readOnlyRoadReference(asset,payload={}){
 const historic=asRecord(payload.roadContext);
 const saved=Object.keys(historic).length>0;
 const source=saved?historic:currentRoadContext(asset);
 return {
  source:saved?'Saved assessment road details':'Current register reference (not an assessment-time snapshot)',
  rows:ROAD_CONTEXT_LABELS.map(([key,label])=>({key,label,
   value:shownContext(key,key==='gradientClass'&&!present(source[key])?asRecord(payload.attributes).GRADIENT:source[key])}))
 };
}
const labelItem=i=>i?.name||'Unknown item';
const field=(key,label,value,group)=>({key,label,value:shown(value),group});
export function tmh9FieldValueRows(payload={}){
 const surface=payload?.surface;
 const specialSurface=payload?.surfaceSubtype==='Block pavement'||payload?.surfaceSubtype==='Concrete pavement';
 // Do not show empty flexible-pavement defect rows for a block or concrete road.
 const items=specialSurface?[]:ITEMS[surface]||[], choices=specialSurface?[]:CHOICES[surface]||[];
 const recorded=new Map((Array.isArray(payload.ratings)?payload.ratings:[])
  .filter(r=>r&&typeof r.code==='string').map(r=>[r.code,r]));
 const attrs=asRecord(payload.attributes), rows=[];
 const earth=payload.surfaceSubtype==='Earth Road';
 for(const item of items){
  const excluded=earth&&['GRV_GRAVEL_QUALITY','GRV_GRAVEL_QUANTITY'].includes(item.code);
  const r=recorded.get(item.code);
  if(item.kind==='de'){
   rows.push(field(item.column.toLowerCase()+'_deg',labelItem(item)+' · degree',
    excluded?'N/A (Earth Road)':r?.degree,'Defect ratings'));
   rows.push(field(item.column.toLowerCase()+'_ext',labelItem(item)+' · extent',
    excluded?'N/A (Earth Road)':r?.extent,'Defect ratings'));
  }else{
   const rating=Number.isInteger(r?.degree)?r.degree+1:null;
   rows.push(field(item.column.toLowerCase(),labelItem(item),
     excluded?'N/A (Earth Road)':rating,'Condition ratings'));
  }
 }
 // Screenshot-specific supplemental field: captured separately from the current
 // TMH 18 VCU scoring catalogue so this observation never changes an approved VCI.
 if(surface==='Gravel')rows.push(field('dustiness_deg','Dustiness degree (additional field, not scored)',asRecord(payload.roadContext).dustinessDegree,'Supplemental TMH 9 observation'));
 for(const choice of choices){
  const excluded=earth&&['GQUAL_OVERSIZE','GQUAL_CLAY','GQUAL_LOOSE'].includes(choice.column);
  rows.push(field(choice.column.toLowerCase(),choice.label,
   excluded?'N/A (Earth Road)':attrs[choice.column],'Coded attributes and problem flags'));
 }
 if(Array.isArray(payload.surfaceObservations)){
  for(const obs of payload.surfaceObservations){
   if(!obs||typeof obs.code!=='string')continue;
   const key=obs.code.toLowerCase(),label=SPECIAL_FIELD_LABELS[obs.code]||obs.code;
   const answer=value=>value===null?'Not applicable':value;
   if(Object.hasOwn(obs,'degree')){
    rows.push(field(key+'_deg',label+' · degree',answer(obs.degree),'Block / concrete observations'));
    rows.push(field(key+'_ext',label+' · extent',answer(obs.extent),'Block / concrete observations'));
   }else rows.push(field(key,label+' · rating',answer(obs.rating),'Block / concrete observations'));
  }
 }
 const details=asRecord(payload.surfaceDetails);
 for(const [key,value] of Object.entries(details)){
  rows.push(field(key,SPECIAL_DETAIL_LABELS[key]||key.replace(/([A-Z])/g,' $1').trim(),value,'Block / concrete details'));
 }
 // Unknown legacy keys can be displayed, but are not treated as new approved TMH 9 fields.
 for(const [key,value] of Object.entries(attrs))
  if(!choices.some(c=>c.column===key))rows.push(field(key,key,value,'Legacy saved attributes'));
 for(const r of recorded.values())
  if(!items.some(i=>i.code===r.code)){
   rows.push(field(r.code+'_deg',r.code+' · degree',r.degree,'Legacy saved ratings'));
   rows.push(field(r.code+'_ext',r.code+' · extent',r.extent,'Legacy saved ratings'));
  }
 return rows;
}
export function photoReferenceRows(record){
 const ids=Array.isArray(record?.evidence_ids)?record.evidence_ids:[];
 const context=asRecord(record?.payload?.roadContext);
 const byIndex=(i)=>Number.isInteger(i)&&i>=0&&i<ids.length&&ids[i]
  ?'Photo attached · evidence '+(i+1):'Not recorded';
 // Show the historical role-specific labels only when a legacy assessment
 // explicitly recorded them. New defect images have no start/end role.
 const legacy=Number.isInteger(context.startPhotoIndex)||Number.isInteger(context.endPhotoIndex);
 return [
  ...(legacy?[
   {key:'start_photo',label:'Start photo',value:byIndex(context.startPhotoIndex)},
   {key:'end_photo',label:'End photo',value:byIndex(context.endPhotoIndex)}
  ]:[]),
  {key:'other_photos',label:'Defect/evidence photos',value:ids.length}
 ];
}
