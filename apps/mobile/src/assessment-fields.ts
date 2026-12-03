import {reassessmentFields,isRoadReassessment,buildReassessment} from './road-reassessment.ts';
import type {PositionObservation} from './workflows';
import { validateFieldCapture } from './field-capture.ts';
export type CaptureKind = 'TMH9_VISUAL_DRAFT'|'TRAFFIC_COUNT'|'ROAD_SIGN'|'TMH19_STRUCTURE_INSPECTION'|'ROAD_STATUS_REASSESSMENT'|'ROAD_SURFACE_REASSESSMENT';
export type Field = {key:string;label:string;options?:string[];optionLabels?:Record<string,string>;numeric?:boolean;max?:number};
export const trafficClasses = [['cars','Cars'],['lightDelivery','Light delivery vehicles'],['motorcycles','Motorcycles'],['minibusTaxis','Minibus taxis'],['buses','Buses'],['trucksShort','Short trucks'],['trucksMedium','Medium trucks'],['trucksLong','Long trucks'],['animalDrawn','Animal-drawn transport'],['nmt','Pedestrians/cyclists']] as const;
const text=(key:string,label:string,max=100):Field=>({key,label,max});
const number=(key:string,label:string):Field=>({key,label,numeric:true});
const choice=(key:string,label:string,options:string[]):Field=>({key,label,options});
export const captureFields:Record<Exclude<CaptureKind,'TMH9_VISUAL_DRAFT'>,Field[]>={
 ...reassessmentFields,
 TRAFFIC_COUNT:[text('countDate','Count date (YYYY-MM-DD)',10),text('counter','Enumerator / field inspector'),text('station','Count station',80),choice('method','Method',['Manual','Automatic (ATC)','Video']),choice('direction','Direction',['Both directions','Primary direction','Secondary direction','One direction']),number('durationHours','Actual count duration (hours)'),number('expansionFactor','Engineer-supplied expansion factor (optional)'),...trafficClasses.map(([key,label])=>number('count_'+key,label+' — observed count'))],
 ROAD_SIGN:[text('surveyedAt','Observation date (YYYY-MM-DD)',10),text('signCode','Observed sign code',20),text('description','Description',150),choice('category','Category',['Regulatory','Warning','Guidance','Information','Tourism','Temporary','Other']),choice('side','Roadside position',['Left','Right','Overhead','Median']),number('chainageKm','Measured chainage km (optional)'),choice('condition','Observed condition',['Good','Fair','Poor','Damaged','Missing']),choice('retroreflectivity','Retroreflectivity',['Not checked','Adequate','Inadequate'])],
 TMH19_STRUCTURE_INSPECTION:[text('inspectedAt','Inspection date (YYYY-MM-DD)',10),text('inspector','Inspector'),choice('structureType','Structure type',['Bridge','Major Culvert','Minor Culvert','Retaining Wall','Gantry','Tunnel','Low-Level Bridge','Low-Level River Crossing','Light Mast']),text('item','Structure element assessed',80),choice('assessmentState','Assessment state',['Assessed','Not inspected','Not applicable']),number('degree','Observed degree (0–4)'),number('extent','Extent (1–4 if defect present)'),number('relevancy','Relevancy (1–4 if defect present)'),number('urgency','Urgency (0–3 if defect present)')]
};
export function makeFieldPayload(kind:Exclude<CaptureKind,'TMH9_VISUAL_DRAFT'>,values:Record<string,string>,profile:string,position?:Record<string,unknown>,meta:Record<string,unknown>={}) {
 if(isRoadReassessment(kind))return buildReassessment(kind,values,profile,meta,position as PositionObservation|undefined);
 const n=(key:string)=>values[key]?.trim()?Number(values[key]):null;
 const d:Record<string,unknown>=Object.fromEntries(captureFields[kind].map(field=>[field.key,values[field.key]||'']));
 d.notes=values.notes||'';
 if(kind==='TRAFFIC_COUNT'){
  const counts:Record<string,number|null>={};
  for(const [key] of trafficClasses) counts[key]=n('count_'+key);
  for(const [key] of trafficClasses) delete d['count_'+key];
  Object.assign(d,{durationHours:n('durationHours'),expansionFactor:n('expansionFactor'),counts});
 }
 if(kind==='ROAD_SIGN')Object.assign(d,{chainageKm:n('chainageKm'),latitude:position?.latitude??null,longitude:position?.longitude??null,installedYear:null});
 if(kind==='TMH19_STRUCTURE_INSPECTION'){
  const degree=values.assessmentState==='Assessed'?n('degree'):null;
  Object.assign(d,{degree,extent:degree!==null&&degree>0?n('extent'):null,relevancy:degree!==null&&degree>0?n('relevancy'):null,urgency:degree!==null&&degree>0?n('urgency'):null});
 }
 if(position)d.position=position;
 const issue=validateFieldCapture(kind,d,profile);
 if(issue)throw new Error(issue==='TRAFFIC_CLASS_COUNT_REQUIRED'?'Enter every observed traffic class explicitly. Blank is not zero.':issue.replaceAll('_',' ').toLowerCase());
 return d;
}
