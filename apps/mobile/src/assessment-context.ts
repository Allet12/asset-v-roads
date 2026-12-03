import {currentRoadContext,validateRoadContext} from './vendor/tmh9-complete-record.mjs';
import {descriptor} from './vendor/assessment-draft.mjs';
import type {Field} from './assessment-fields';
type Data=Record<string,unknown>;
export const ROAD_CONTEXT_FIELDS:Field[]=[
 {key:'roadName',label:'Road name',max:160},{key:'lengthKm',label:'Recorded road length (km)',numeric:true},
 {key:'roadWidthM',label:'Road / travelled-way width (m)',numeric:true},
 {key:'gradientClass',label:'Gradient class',options:['F','M','S']},
 {key:'longitudinalSlopePercent',label:'Longitudinal slope / grade (%)'},
 {key:'crossfallPercent',label:'Crossfall / transverse slope (%)',numeric:true},
 {key:'terrainClass',label:'Terrain class',options:['F','R','M']},{key:'laneCount',label:'Traffic lanes',numeric:true},
 {key:'shoulderLeftWidthM',label:'Left shoulder width (m)',numeric:true},{key:'shoulderRightWidthM',label:'Right shoulder width (m)',numeric:true},
 {key:'rcamClass',label:'RCAM class',max:160},{key:'routeClass',label:'TMH 9 route class',options:['1','2','3','4','5']},
 {key:'trafficClass',label:'Traffic class',options:['VL','L','M','H','VH']},
 {key:'municipality',label:'Municipality',max:160},{key:'town',label:'Town',max:160},{key:'suburb',label:'Suburb / village',max:160},
 {key:'ward',label:'Ward',max:160},{key:'speedLimitKmh',label:'Speed limit (km/h)',numeric:true},
 {key:'dustinessDegree',label:'Dustiness degree (supplemental, not scored)',options:['1','2','3','4','5']}
];
const numbers=new Set(['lengthKm','roadWidthM','longitudinalSlopePercent','crossfallPercent','laneCount','shoulderLeftWidthM','shoulderRightWidthM','speedLimitKmh','dustinessDegree']);
export function contextValues(asset:{name:string;domain_metadata?:Data},saved?:Data){
 const source=saved||currentRoadContext({name:asset.name,domainMetadata:asset.domain_metadata||{}});
 return Object.fromEntries(ROAD_CONTEXT_FIELDS.map(field=>[field.key,source[field.key]==null?'':String(source[field.key])]));
}
export function buildRoadContext(values:Record<string,string>,original:Data={}){
 const result={...original};
 for(const field of ROAD_CONTEXT_FIELDS){
  if(values[field.key]===undefined)continue;
  const value=values[field.key].trim();
  result[field.key]=value===''?null:numbers.has(field.key)?Number(value):value;
  if(validateRoadContext({[field.key]:result[field.key]}).length)throw Error('Check '+field.label+'. Use a valid recorded value, or leave it blank.');
 }
 if(validateRoadContext(result).length)throw Error('Saved road details contain unsupported fields. Existing saved details were retained; do not replace them with incomplete data.');
 return result;
}
// Specialised observations are not erased when a generic notes/context editor is used.
export function preserveSpecialisedObservations(draft:Data,original?:Data){
 if(!original)return draft;
 const special=Object.hasOwn(original,'surfaceObservations')||Object.hasOwn(original,'surfaceDetails');
 if(special&&(draft.surface!==original.surface||draft.surfaceSubtype!==original.surfaceSubtype))throw Error('Create a new assessment to change the surface classification. This saved record contains surface-specific observations that must be retained.');
 const ratings=Array.isArray(original.ratings)?original.ratings as Data[]:[];
 const updated=Array.isArray(draft.ratings)?draft.ratings as Data[]:[];
 const known=new Set(descriptor(String(original.surface)).items.map(item=>item.code));
 if(ratings.some(row=>!known.has(String(row.code))&&!updated.some(next=>next.code===row.code)))throw Error('This amendment would remove specialised saved ratings. Use the complete specialised assessment editor.');
 const authored=Object.hasOwn(draft,'surfaceObservations')&&Object.hasOwn(draft,'surfaceDetails');
 return {...draft,...(!authored&&Object.hasOwn(original,'surfaceObservations')?{surfaceObservations:original.surfaceObservations}:{}),...(!authored&&Object.hasOwn(original,'surfaceDetails')?{surfaceDetails:original.surfaceDetails}:{})};
}
