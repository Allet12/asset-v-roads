import {notebookRecord} from './notebook-model.ts';
import type {RecordData} from './workspace-api.ts';
export function fieldWorkStatus(rows:{id:string;generation:number;data:RecordData}[]){
 const result={drafts:0,waiting:0,received:0,needsReview:0,unreadable:0};
 for(const row of rows){
  if(row.data.kind!=='assessment')continue;
  try{const record=notebookRecord(row);switch(record.data.state){case 'Draft':result.drafts++;break;case 'Queued':result.waiting++;break;case 'Received':result.received++;break;case 'Uncertain':case 'Conflict':result.needsReview++;break;}}
  catch{result.unreadable++;}
 }
 return result;
}
export function savedAssetStatus(rows:{data:RecordData}[]){
 const ids=new Set<string>();const result={roads:0,structures:0,unreadable:0};
 for(const row of rows){const asset=row.data.asset as RecordData|undefined;
  if(row.data.kind!=='offline-asset'||!asset||typeof asset.id!=='string'||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(asset.id)||typeof asset.asset_tag!=='string'||typeof asset.name!=='string'||!['road-linear','civil-structure'].includes(String(asset.capture_profile))){result.unreadable++;continue;}
  if(ids.has(asset.id))continue;ids.add(asset.id);if(asset.capture_profile==='road-linear')result.roads++;else result.structures++;
 }
 return result;
}
