import { ApiError } from './api-error.ts';
export type LengthTotal={km:number;roadCount:number;withoutLength:number};
export type SurfaceLength=LengthTotal&{surface:'Paved'|'Gravel'|'Other';subcategories:(LengthTotal&{name:string})[]};
export type NetworkLengthSummary={schemaVersion:1;unit:'km';totalKm:number;roadCount:number;withoutLength:number;surfaces:SurfaceLength[]};
export const SURFACE_SUBCATEGORIES={Gravel:['Gravel Road','Earth Road','Earth','Ashfield','Reflect','Lock'],Paved:['Flexible Pavement','Block pavement','Concrete pavement','Block Paved','Flex Pave','Concrete'],Other:[]} as const;
const object=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=='object'||Array.isArray(v))throw new ApiError('INVALID_RESPONSE');return v as Record<string,unknown>;};
function total(value:unknown):LengthTotal{
 const row=object(value);
 if(typeof row.km!=='number'||!Number.isFinite(row.km)||row.km<0||
   !Number.isSafeInteger(row.roadCount)||Number(row.roadCount)<0||
   !Number.isSafeInteger(row.withoutLength)||Number(row.withoutLength)<0||Number(row.withoutLength)>Number(row.roadCount)||
   Number(row.roadCount)===Number(row.withoutLength)&&row.km!==0)throw new ApiError('INVALID_RESPONSE');
 return {km:row.km,roadCount:Number(row.roadCount),withoutLength:Number(row.withoutLength)};
}
function reconcile(parent:LengthTotal,children:LengthTotal[]){
 if(children.reduce((sum,row)=>sum+row.roadCount,0)!==parent.roadCount||
   children.reduce((sum,row)=>sum+row.withoutLength,0)!==parent.withoutLength||
   Math.abs(children.reduce((sum,row)=>sum+row.km,0)-parent.km)>0.000001*(children.length+1))throw new ApiError('INVALID_RESPONSE');
}
export function parseNetworkLengthSummary(value:unknown):NetworkLengthSummary{
 const row=object(value);
 if(row.schemaVersion!==1||row.unit!=='km'||!Array.isArray(row.surfaces)||row.surfaces.length!==3)throw new ApiError('INVALID_RESPONSE');
 const surfaces:SurfaceLength[]=row.surfaces.map(raw=>{
  const surface=object(raw),numbers=total(surface);
  if(!['Paved','Gravel','Other'].includes(String(surface.surface))||!Array.isArray(surface.subcategories)||!surface.subcategories.length||surface.subcategories.length>1000)throw new ApiError('INVALID_RESPONSE');
  const subcategories=surface.subcategories.map(raw=>{
   const sub=object(raw);if(typeof sub.name!=='string'||!sub.name.trim()||sub.name.length>80)throw new ApiError('INVALID_RESPONSE');
   return {...total(sub),name:sub.name};
  });
  if(new Set(subcategories.map(sub=>sub.name)).size!==subcategories.length)throw new ApiError('INVALID_RESPONSE');
  reconcile(numbers,subcategories);return {...numbers,surface:surface.surface as SurfaceLength['surface'],subcategories};
 });
 if(new Set(surfaces.map(surface=>surface.surface)).size!==3)throw new ApiError('INVALID_RESPONSE');
 const network=total({...row,km:row.totalKm});reconcile(network,surfaces);
 return {schemaVersion:1,unit:'km',totalKm:network.km,roadCount:network.roadCount,withoutLength:network.withoutLength,surfaces};
}
export function lengthLabel(total:LengthTotal){
 if(total.roadCount>0&&total.roadCount===total.withoutLength)return '— km';
 return new Intl.NumberFormat('en-US',{useGrouping:true,minimumFractionDigits:3,maximumFractionDigits:3}).format(total.km)+' km';
}
export function orderedSubcategories(surface:SurfaceLength){
 const expected:readonly string[]=SURFACE_SUBCATEGORIES[surface.surface];
 const rank=(name:string)=>{const index=expected.indexOf(name);return index>=0?index:name==='Not specified'?10000:100;};
 return [...surface.subcategories].sort((a,b)=>rank(a.name)-rank(b.name)||a.name.localeCompare(b.name,'en-ZA'));
}
