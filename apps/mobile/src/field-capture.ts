// Road-only additional field records. No methodology calculation or guessed observations.
const dateOk=(v:unknown)=>{
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||v>new Date().toISOString().slice(0,10))return false;
 const d=new Date(v);return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v;
};
const safe=(v:unknown)=>typeof v==='string'?v.trim():'';
const finite=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const integer=(v:unknown,min:number,max:number)=>Number.isInteger(v)&&finite(v,min,max);
const optionalCoord=(v:unknown,min:number,max:number)=>v===null||v===undefined||finite(v,min,max);
export const CAPTURE_KINDS=['TRAFFIC_COUNT','ROAD_SIGN','TMH19_STRUCTURE_INSPECTION','ROAD_SURFACE_REASSESSMENT','ROAD_STATUS_REASSESSMENT'] as const;
export function validateFieldCapture(type:string,payload:any,profile:string):string|null{
 if(!CAPTURE_KINDS.includes(type as any))return 'UNKNOWN_FIELD_CAPTURE';
 if(!payload||typeof payload!=='object'||Array.isArray(payload))return 'INVALID_FIELD_PAYLOAD';
 const d=payload;
 if(d.position!==undefined&&d.position!==null){
  const p=d.position;
  if(!p||typeof p!=='object'||Array.isArray(p)||
    Object.keys(p).some(k=>!['latitude','longitude','accuracyM','capturedAt','source'].includes(k))||
    p.source!=='device-geolocation'||!finite(p.latitude,-90,90)||!finite(p.longitude,-180,180)||
    !finite(p.accuracyM,0,5000)||typeof p.capturedAt!=='string'||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(p.capturedAt)||
    !Number.isFinite(Date.parse(p.capturedAt))||
    Date.parse(p.capturedAt)>Date.now()+5*60*1000||
    Date.parse(p.capturedAt)<Date.now()-24*3600*1000)
    return 'INVALID_DEVICE_GPS_PROVENANCE';
  if((type==='ROAD_SIGN'||(type==='TRAFFIC_COUNT'&&(d.latitude!=null||d.longitude!=null)))&&
    (d.latitude!==p.latitude||d.longitude!==p.longitude))
    return type==='ROAD_SIGN'?'ROAD_SIGN_POSITION_CONFLICT':'TRAFFIC_COUNT_POSITION_CONFLICT';
 }

 // GeoForm-style observed segment statuses. These are field evidence, not a deletion,
 // RRAMS classification overwrite, or an independent engineering approval.
 if(type==='ROAD_STATUS_REASSESSMENT'){
  if(profile!=='road-linear')return 'ROAD_ASSET_REQUIRED';
  const allowed=['segmentStatus','observedAt','assessor','direction','notes','startKm','endKm','gps'];
  if(Object.keys(d).some(k=>!allowed.includes(k)))return 'UNSUPPORTED_STATUS_REASSESSMENT_FIELD';
  // 5 (Upgrade to Paved) must use the photographed, signed RRAMS paving path.
  // "" / Remove response clears the client selection and is never stored as a capture.
  if(!['1','2','3','4','6','7','8','9','10'].includes(d.segmentStatus))
   return 'INVALID_ROAD_SEGMENT_STATUS';
  if(!['N','S','E','W'].includes(d.direction))return 'INVALID_ROAD_REASSESSMENT_DIRECTION';
  if(!dateOk(d.observedAt)||safe(d.assessor).length<2||safe(d.assessor).length>100)
   return 'INVALID_ROAD_REASSESSMENT_OBSERVATION';
  if((d.startKm!=null||d.endKm!=null)&&
    (!finite(d.startKm,0,1000)||!finite(d.endKm,0,1000)||d.endKm<=d.startKm))
   return 'INVALID_ROAD_REASSESSMENT_CHAINAGE';
  if(d.notes!=null&&(typeof d.notes!=='string'||d.notes.length>2000))
   return 'INVALID_ROAD_REASSESSMENT_NOTES';
  if(d.gps!=null){
   const p=d.gps;
   if(typeof p!=='object'||Array.isArray(p)||
    Object.keys(p).some(k=>!['latitude','longitude','accuracyM','recordedAt'].includes(k))||
    !finite(p.latitude,-90,90)||!finite(p.longitude,-180,180)||
    !finite(p.accuracyM,0,5000)||typeof p.recordedAt!=='string'||
    Number.isNaN(Date.parse(p.recordedAt))||
    Date.parse(p.recordedAt)>Date.now()+5*60*1000)
    return 'INVALID_ROAD_REASSESSMENT_GPS';
  }
  return null;
 }
 if(type==='ROAD_SURFACE_REASSESSMENT'){
  if(profile!=='road-linear')return 'ROAD_ASSET_REQUIRED';
  const allowed=['previousSurface','previousSubtype','newSurface','surfaceSubtype',
   'tmh18SurfaceType','tmh18SegmentStatus','changeExtent','startKm','endKm','observedAt','surfaceDate',
   'baseDate','assessor','lanes','shoulders','roadType','terrain','direction','notes','gps'];
  if(Object.keys(d).some(k=>!allowed.includes(k)))return 'UNSUPPORTED_SURFACE_REASSESSMENT_FIELD';
  if(d.previousSurface!=='Gravel'||d.newSurface!=='Paved'||d.tmh18SegmentStatus!=='5')return 'INVALID_SURFACE_TRANSITION';
  const subtypes:{[key:string]:string[]}={
   'Flexible Pavement':['FLEX'],'Block pavement':['BLOC'],
   'Concrete pavement':['CJP','DJP','CRC','UTCP']
  };
  if(!subtypes[d.surfaceSubtype]?.includes(d.tmh18SurfaceType))return 'INVALID_PAVED_SURFACE_TYPE';
  if(!['Full','Partial'].includes(d.changeExtent)||
   !finite(d.startKm,0,1000)||!finite(d.endKm,0,1000)||d.endKm<=d.startKm)
   return 'INVALID_REASSESSMENT_CHAINAGE';
  if(!dateOk(d.observedAt)||safe(d.assessor).length<2||safe(d.assessor).length>100)
   return 'INVALID_REASSESSMENT_OBSERVATION';
  if(d.surfaceDate!=null&&d.surfaceDate!==''&&(!dateOk(d.surfaceDate)||d.surfaceDate>d.observedAt))
   return 'INVALID_REASSESSMENT_SURFACE_DATE';
  if(d.baseDate!=null&&d.baseDate!==''&&(!dateOk(d.baseDate)||d.baseDate>d.observedAt))
   return 'INVALID_REASSESSMENT_BASE_DATE';
  if(d.previousSubtype!=null&&(typeof d.previousSubtype!=='string'||d.previousSubtype.length>80))
   return 'INVALID_REASSESSMENT_PRIOR_SUBTYPE';
  if(d.lanes!=null&&!integer(d.lanes,1,99))return 'INVALID_REASSESSMENT_LANES';
  if(d.shoulders!=null&&!integer(d.shoulders,0,9))return 'INVALID_REASSESSMENT_SHOULDERS';
  if(d.roadType!=null&&d.roadType!==''&&!/^(S2U|S2P|N2U|N2P|D[1-9]P)$/.test(d.roadType))
   return 'INVALID_REASSESSMENT_ROAD_TYPE';
  if(d.terrain!=null&&!['','F','R','M'].includes(d.terrain))return 'INVALID_REASSESSMENT_TERRAIN';
  if(d.direction!=null&&!['','N','S','E','W'].includes(d.direction))return 'INVALID_REASSESSMENT_DIRECTION';
  if(d.notes!=null&&(typeof d.notes!=='string'||d.notes.length>2000))
   return 'INVALID_REASSESSMENT_NOTES';
  if(d.gps!=null){
   const p=d.gps;
   if(typeof p!=='object'||Array.isArray(p)||
    Object.keys(p).some(k=>!['latitude','longitude','accuracyM','recordedAt'].includes(k))||
    !finite(p.latitude,-90,90)||!finite(p.longitude,-180,180)||
    !finite(p.accuracyM,0,5000)||typeof p.recordedAt!=='string'||
    Number.isNaN(Date.parse(p.recordedAt))||
    Date.parse(p.recordedAt)>Date.now()+5*60*1000)
    return 'INVALID_REASSESSMENT_GPS';
  }
  return null;
 }
 if(type==='TRAFFIC_COUNT'){
  if(profile!=='road-linear')return 'ROAD_ASSET_REQUIRED';
  // Older observations may have no coordinates. Any supplied location must be a complete pair.
  if((d.latitude!=null||d.longitude!=null)&&
    (!finite(d.latitude,-90,90)||!finite(d.longitude,-180,180)))
   return 'INVALID_TRAFFIC_COUNT_LOCATION';
  if(!dateOk(d.countDate)||!safe(d.counter)||safe(d.counter).length<2||
    safe(d.station).length>80||!['Manual','Automatic (ATC)','Video'].includes(d.method)||
    !['Both directions','Primary direction','Secondary direction','One direction'].includes(d.direction)||
    !finite(d.durationHours,0.01,8784)||!optionalCoord(d.expansionFactor,0.001,20))
    return 'INVALID_TRAFFIC_COUNT';
  const keys=['cars','lightDelivery','motorcycles','minibusTaxis','buses','trucksShort',
              'trucksMedium','trucksLong','animalDrawn','nmt'];
  if(!d.counts||keys.some(k=>!integer(d.counts[k],0,10000000)))return 'TRAFFIC_CLASS_COUNT_REQUIRED';
  return null;
 }
 if(type==='ROAD_SIGN'){
  if(profile!=='road-linear')return 'ROAD_ASSET_REQUIRED';
  if(!dateOk(d.surveyedAt)||!safe(d.signCode)||safe(d.signCode).length>20||
    !['Regulatory','Warning','Guidance','Information','Tourism','Temporary','Other'].includes(d.category)||
    !['Left','Right','Overhead','Median'].includes(d.side)||
    !['Good','Fair','Poor','Damaged','Missing'].includes(d.condition)||
    !['Adequate','Inadequate','Not checked'].includes(d.retroreflectivity)||
    !optionalCoord(d.chainageKm,0,1000)||!optionalCoord(d.latitude,-90,90)||
    !optionalCoord(d.longitude,-180,180))return 'INVALID_ROAD_SIGN';
  return null;
 }
 if(profile!=='civil-structure')return 'ROAD_STRUCTURE_REQUIRED';
 if(!['Bridge','Major Culvert','Minor Culvert','Retaining Wall','Gantry','Tunnel','Low-Level Bridge','Low-Level River Crossing','Light Mast'].includes(d.structureType))return 'INVALID_TMH19_STRUCTURE_TYPE';
 if(!dateOk(d.inspectedAt)||safe(d.inspector).length<2||!safe(d.item)||safe(d.item).length>80||
   !['Assessed','Not inspected','Not applicable'].includes(d.assessmentState))
   return 'INVALID_TMH19_ASSESSMENT';
 if(d.assessmentState!=='Assessed')return d.degree===null&&d.extent===null&&
   d.relevancy===null&&d.urgency===null?null:'UNASSESSED_STRUCTURE_CANNOT_HAVE_RATINGS';
 if(!integer(d.degree,0,4))return 'INVALID_TMH19_DEGREE';
 if(d.degree===0)return d.extent===null&&d.relevancy===null&&d.urgency===null?
   null:'ZERO_DEGREE_CANNOT_HAVE_OTHER_RATINGS';
 return integer(d.extent,1,4)&&integer(d.relevancy,1,4)&&integer(d.urgency,0,3)?
   null:'TMH19_DERU_REQUIRED';
}

