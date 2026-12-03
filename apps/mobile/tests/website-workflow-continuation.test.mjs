import {test} from 'node:test';
import assert from 'node:assert/strict';
import {workspaceApi} from '../src/workspace-api.ts';
import {assignRoadsInBulk} from '../src/vendor/tmh9-bulk-assignments-core.mjs';
const id=n=>`${String(n).padStart(8,'0')}-1111-4111-8111-111111111111`;
test('website bulk transport accounts for partial results and never repeats successful assignments',async()=>{
 const calls=[];const result=await assignRoadsInBulk({roadIds:[id(1),id(2),id(3)],assigneeId:id(9),concurrency:1,post:async(path,payload)=>{calls.push(payload.assetId);assert.equal(path,'/api/road-field-assignments');if(payload.assetId===id(2))throw Error('ROAD_ALREADY_ASSIGNED');if(payload.assetId===id(3))throw Error('NETWORK');return {assignment:{id:id(20)}};}});
 assert.deepEqual(calls,[id(1),id(2),id(3)]);assert.deepEqual(result.assigned,[id(1)]);assert.deepEqual(result.skipped,[id(2)]);assert.deepEqual(result.failed,[{id:id(3),error:'NETWORK'}]);
});
test('bulk assignment stops subsequent requests after identity or authorisation failure',async()=>{
 const calls=[];const result=await assignRoadsInBulk({roadIds:[id(1),id(2),id(3)],assigneeId:id(9),concurrency:1,post:async(_path,payload)=>{calls.push(payload.assetId);throw Error('FORBIDDEN');}});
 assert.deepEqual(calls,[id(1)]);assert.deepEqual(result.remaining,[id(2),id(3)]);
});
test('delivery retry uses the website route and requires a matching pending receipt',async()=>{
 const item={id:id(1),status:'Failed',domain_capture_id:id(2)},calls=[];
 const api=workspaceApi(async(...args)=>{calls.push(args);return {...item,status:'Pending'};});
 await api.retryIntegrationDelivery('session',item);assert.deepEqual(calls[0],['/api/integration-deliveries/'+item.id+'/retry','session',{}]);
 await assert.rejects(api.retryIntegrationDelivery('session',{...item,status:'Delivered'}));assert.equal(calls.length,1);
 const bad=workspaceApi(async()=>({...item,status:'Delivered'}));await assert.rejects(bad.retryIntegrationDelivery('session',item));
 const wrong=workspaceApi(async()=>({...item,id:id(3),status:'Pending'}));await assert.rejects(wrong.retryIntegrationDelivery('session',item));
});
