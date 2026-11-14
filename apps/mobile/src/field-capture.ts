// Road-only additional field records. No methodology calculation or guessed observations.
const dateOk=(v:unknown)=>{
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||v>new Date().toISOString().slice(0,10))return false;
 const d=new Date(v);return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v;
};
const safe=(v:unknown)=>typeof v==='string'?v.trim():'';
const finite=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const integer=(v:unknown,min:number,max:number)=>Number.isInteger(v)&&finite(v,min,max);
const optionalCoord=(v:unknown,min:number,max:number)=>v===null||v===undefined||finite(v,min,max);
export const CAPTURE_KINDS=['TRAFFIC_COUNT','ROAD_SIGN','TMH19_STRUCTURE_INSPECTION'] as const;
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
  if(type==='ROAD_SIGN'&&
    (d.latitude!==p.latitude||d.longitude!==p.longitude))
    return 'ROAD_SIGN_POSITION_CONFLICT';
 }
 if(type==='TRAFFIC_COUNT'){
  if(profile!=='road-linear')return 'ROAD_ASSET_REQUIRED';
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
