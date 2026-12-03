import {ApiError} from './api-error.ts';
import type {RecordData} from './workspace-api.ts';
export type LinkedCapture=RecordData&{id:string;asset_id:string;capture_type:string;payload:RecordData;captured_at?:string|null;status?:string};
export type LinkedStructure=RecordData&{id:string;name:string;asset_tag:string;domain_metadata:RecordData;capture_profile:'civil-structure'};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const LINKED_CAPTURE_TYPES=['TMH9_VISUAL_DRAFT','TRAFFIC_COUNT','ROAD_SIGN','TMH19_STRUCTURE_INSPECTION','ROAD_STATUS_REASSESSMENT','ROAD_SURFACE_REASSESSMENT'] as const;
function object(value:unknown):RecordData{if(!value||typeof value!=='object'||Array.isArray(value))throw new ApiError('INVALID_RESPONSE');return value as RecordData;}
export function readCapturePage(value:unknown,assetId:string,offset:number,kind:string){
 const result=object(value);
 if(result.offset!==offset||result.limit!==25||!Array.isArray(result.items)||result.items.length>25)throw new ApiError('INVALID_RESPONSE');
 const seen=new Set();
 const items=result.items.map(raw=>{
  const row=object(raw);
  if(typeof row.id!=='string'||!uuid.test(row.id)||seen.has(row.id)||row.asset_id!==assetId)throw new ApiError('INVALID_RESPONSE');
  if(row.captured_at!=null&&typeof row.captured_at!=='string'||row.status!=null&&typeof row.status!=='string')throw new ApiError('INVALID_RESPONSE');
  seen.add(row.id);return row;
 }).filter(row=>row.capture_type===kind).map(row=>({...row,payload:object(row.payload)} as LinkedCapture));
 // Older services may ignore captureType; filter the selected page locally,
 // but retain pagination based on the actual server page, not matching rows.
 return {items,hasNext:result.items.length===25};
}
export function readStructuresPage(value:unknown,roadId:string,roadTag:string,offset:number){
 const result=object(value);
 if(result.offset!==offset||result.limit!==25||!Array.isArray(result.items)||result.items.length>25||typeof result.truncated!=='boolean'||result.total!==null&&(!Number.isSafeInteger(result.total)||Number(result.total)<0||result.items.length>0&&Number(result.total)<offset+result.items.length))throw new ApiError('INVALID_RESPONSE');
 const seen=new Set();
 const items=result.items.map(raw=>{
  const row=object(raw),meta=object(row.domain_metadata);
  if(typeof row.id!=='string'||!uuid.test(row.id)||seen.has(row.id)||row.capture_profile!=='civil-structure'||row.parent_asset_id!==roadId&&meta.parentRoadId!==roadTag||typeof row.asset_tag!=='string'||typeof row.name!=='string')throw new ApiError('INVALID_RESPONSE');
  seen.add(row.id);return {...row,domain_metadata:meta} as LinkedStructure;
 });
 return {items,total:result.total as number|null,truncated:result.truncated,hasNext:result.total===null?items.length===25:offset+items.length<Number(result.total)};
}
export function validSelectedPage(id:string,offset:number,kind?:string){if(!uuid.test(id)||!Number.isSafeInteger(offset)||offset<0||offset>100000||kind!==undefined&&!LINKED_CAPTURE_TYPES.includes(kind as typeof LINKED_CAPTURE_TYPES[number]))throw new ApiError('INVALID_RESPONSE');}
