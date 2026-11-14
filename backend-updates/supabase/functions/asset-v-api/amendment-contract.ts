import { validateFieldCapture } from './field-capture.ts';
const fields:Record<string,string[]>={
 TMH9_VISUAL_DRAFT:['format','surface','observedAt','startKm','endKm','notes','ratings','attributes'],
 TRAFFIC_COUNT:['countDate','counter','station','method','direction','durationHours','expansionFactor','counts','notes'],
 ROAD_SIGN:['surveyedAt','signCode','description','category','side','chainageKm','latitude','longitude','condition','retroreflectivity','installedYear','notes'],
 TMH19_STRUCTURE_INSPECTION:['inspectedAt','inspector','structureType','item','assessmentState','degree','extent','relevancy','urgency','notes']
};
export function prepareAmendment(original:any,body:any,asset:any,validateRoad:(payload:any)=>string|null){
 if(!fields[original.capture_type])return {issue:'NOT_FIELD_OBSERVATION'};
 if(!body.payload||typeof body.payload!=='object'||Array.isArray(body.payload))return {issue:'INVALID_FIELD_PAYLOAD'};
 if(Object.keys(body.payload).some(key=>!fields[original.capture_type].includes(key)))return {issue:'UNSUPPORTED_AMENDMENT_FIELD'};
 const road=original.capture_type==='TMH9_VISUAL_DRAFT';
 const payload:any={...body.payload,...(road?{}:{roadId:asset.asset_tag})};
 const oldPosition=original.payload?.position;
 if(!road&&oldPosition&&!body.removeRecordedPosition){
  if(original.capture_type==='ROAD_SIGN'&&(payload.latitude!==oldPosition.latitude||payload.longitude!==oldPosition.longitude))return {issue:'REMOVE_INCORRECT_GPS_BEFORE_CHANGING_SIGN_COORDINATES'};
  payload.position=oldPosition;
 }
 const validation={...payload};delete validation.position;
 const issue=road?validateRoad(validation):validateFieldCapture(original.capture_type,validation,asset.capture_profile);
 return issue?{issue}:{payload};
}
