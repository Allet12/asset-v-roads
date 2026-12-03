import {SPECIAL_SURFACE_ITEMS,validateSpecialSurfaceObservations} from './vendor/special-surface-contract.mjs';
type Data=Record<string,unknown>;
export type SpecialResponses=Record<string,Record<string,string>>;
export const isSpecialSurface=(subtype:string)=>subtype==='Block pavement'||subtype==='Concrete pavement';
export function specialSurfaceItems(subtype:string,construction='Unknown'){
 return (SPECIAL_SURFACE_ITEMS[subtype]||[]).filter(item=>subtype!=='Concrete pavement'||!item[4]||!['JCP','JCD','CRC','UTCRC'].includes(construction)|| (item[4]==='jointed'?['JCP','JCD'].includes(construction):['CRC','UTCRC'].includes(construction)));
}
export function savedSpecialDetails(payload?:Data):Record<string,string>{
 const details=payload?.surfaceDetails;if(!details||typeof details!=='object'||Array.isArray(details))return {};
 return Object.fromEntries(Object.entries(details).filter(([,value])=>typeof value==='string'||typeof value==='number').map(([key,value])=>[key,String(value)]));
}
export function savedSpecialResponses(payload?:Data):SpecialResponses{
 if(!Array.isArray(payload?.surfaceObservations))return {};
 return Object.fromEntries(payload.surfaceObservations.filter(row=>row&&typeof row.code==='string').map(row=>[row.code,Object.hasOwn(row,'rating')?{rating:row.rating===null?'NA':String(row.rating)}:{degree:row.degree===null?'NA':String(row.degree),extent:row.extent===null?'':String(row.extent)}]));
}
export function buildSpecialSurface(subtype:string,details:Record<string,string>,responses:SpecialResponses,original?:Data){
 if(!isSpecialSurface(subtype))throw Error('Choose a block or concrete surface.');
 if(original&&(Object.hasOwn(original,'surfaceObservations')||Object.hasOwn(original,'surfaceDetails'))&&validateSpecialSurfaceObservations(original))throw Error('Saved surface fields differ from this app’s verified contract. Retain the original and update the app before amending it.');
 const surfaceDetails:Data={};
 if(subtype==='Block pavement'){
  for(const key of ['blockShapeCode','blockLayPattern','blockChamfer','blockThicknessMm']){
   const value=details[key]?.trim();if(value)surfaceDetails[key]=key==='blockThicknessMm'?Number(value):value;
  }
 }else surfaceDetails.concreteType=details.concreteType||'Unknown';
 const surfaceObservations=specialSurfaceItems(subtype,String(surfaceDetails.concreteType||'Unknown')).map(([code,label,,kind])=>{
  const response=responses[code]||{};
  if(kind==='rating'){
   if(typeof response.rating!=='string'||! /^(?:[1-5]|NA)$/.test(response.rating))throw Error('Record '+label+', or explicitly select N/A.');
   return {code,rating:response.rating==='NA'?null:Number(response.rating)};
  }
  if(typeof response.degree!=='string'||! /^(?:[0-5]|NA)$/.test(response.degree))throw Error('Record '+label+', or explicitly select not applicable.');
  if(response.degree==='NA')return {code,degree:null,extent:null};
  if(response.degree!=='0'&&(typeof response.extent!=='string'||! /^[1-5]$/.test(response.extent)))throw Error('Record the extent for '+label+'.');
  return {code,degree:Number(response.degree),extent:response.degree==='0'?0:Number(response.extent)};
 });
 const result={surfaceSubtype:subtype,surfaceDetails,surfaceObservations};
 const error=validateSpecialSurfaceObservations(result);
 if(error)throw Error(error==='INVALID_BLOCK_THICKNESS'?'Block thickness must be a whole number from 1 to 300 mm.':'Check the recorded surface characteristics and ratings. Blank, invalid and not-applicable values are distinct.');
 return result;
}
