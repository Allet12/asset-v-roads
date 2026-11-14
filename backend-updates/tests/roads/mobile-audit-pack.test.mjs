import test from 'node:test';
import assert from 'node:assert/strict';
import { auditPack } from '../../supabase/functions/asset-v-api/audit-pack.ts';
const id='11111111-1111-4111-8111-111111111111';const entity='22222222-2222-4222-8222-222222222222';
function context(selection=[id],{assetCount=1,eventCount=1}={}){
 const filters=[];let audited=false;
 return {filters,get audited(){return audited;},sb:{from(table){const q={select(){return q;},eq(key,value){filters.push([table,key,value]);return q;},in(key,value){filters.push([table,key,value]);return q;},order(){return q;},limit(value){filters.push([table,'limit',value]);return q;},then(resolve){return Promise.resolve({data:Array.from({length:table==='assets'?assetCount:eventCount},()=>table==='assets'?{id,asset_tag:'R1'}:{id:1,asset_id:id}),error:null}).then(resolve);}};return q;}},body:async()=>({assetIds:selection}),json:(v,status=200)=>new Response(JSON.stringify(v),{status}),fail:(code,status)=>new Response(JSON.stringify({error:code}),{status}),canonical:v=>v,sha:async()=> 'a'.repeat(64),audit:async()=>{audited=true;}};
}
const req=()=>new Request('https://example.invalid/api/audit-pack',{method:'POST'});
test('selected-asset evidence packs filter events by both authorised tenant and asset IDs',async()=>{
 const c=context();const response=await auditPack(req(),'/api/audit-pack',entity,{id,email:'audit@example.invalid'},c);const result=await response.json();assert.equal(response.status,200);assert.equal(result.scope.globalEventsIncluded,false);assert.deepEqual(result.scope.assetIds,[id]);assert.ok(c.filters.some(([table,key,value])=>table==='audit_events'&&key==='entity_id'&&value===entity));assert.ok(c.filters.some(([table,key,value])=>table==='audit_events'&&key==='asset_id'&&value[0]===id));assert.equal(c.audited,true);
});
test('out-of-tenant or missing requested assets never produce an empty success pack',async()=>{
 const c=context([id],{assetCount:0});assert.equal((await auditPack(req(),'/api/audit-pack',entity,{id},c)).status,404);assert.equal(c.audited,false);
});
test('oversized event sets fail rather than silently truncate an evidence manifest',async()=>{
 const c=context([id],{eventCount:5001});assert.equal((await auditPack(req(),'/api/audit-pack',entity,{id},c)).status,413);assert.equal(c.audited,false);
});
test('empty or duplicate selections cannot accidentally request all tenant evidence',async()=>{
 for(const selection of [[],[id,id]])assert.equal((await auditPack(req(),'/api/audit-pack',entity,{id},context(selection))).status,422);
});
