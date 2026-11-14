import test from 'node:test';
import assert from 'node:assert/strict';
import { evidenceDownloadTicket } from '../../supabase/functions/asset-v-api/evidence-download-ticket.ts';
const id='11111111-1111-4111-8111-111111111111';const entity='22222222-2222-4222-8222-222222222222';
function context({missing=false,wrongProfile=false,error=false,size=3}={}){
 const filters=[];let signed=0;
 return {filters,get signed(){return signed;},sb:{from(table){const chain={select(){return chain;},eq(key,value){filters.push([table,key,value]);return chain;},async maybeSingle(){return table==='evidence'?{data:missing?null:{id,asset_id:id,storage_key:'tenant/original',sha256:'a'.repeat(64),size_bytes:size,content_type:'image/jpeg',original_filename:'road.jpg'},error:error?{}:null}:{data:{id,capture_profile:wrongProfile?'movable-general':'road-linear'},error:null};}};return chain;},storage:{from(bucket){assert.equal(bucket,'evidence');return {async createSignedUrl(key,ttl){signed++;assert.equal(key,'tenant/original');assert.equal(ttl,60);return {data:{signedUrl:'https://example.invalid/storage/v1/object/sign/file?token=short'},error:null};}};}}},bucket:'evidence',json:(v,status=200)=>new Response(JSON.stringify(v),{status}),fail:(code,status)=>new Response(JSON.stringify({error:code}),{status})};
}
test('native tickets are authenticated-tenant scoped and expose only signed metadata',async()=>{
 const c=context();const response=await evidenceDownloadTicket(new Request('https://example.invalid'),'\/api/evidence/'+id+'/download-ticket',entity,c);assert.equal(response.status,200);const result=await response.json();assert.equal(result.assetId,id);assert.equal(result.expiresIn,60);assert.equal(result.storage_key,undefined);assert.equal(result.sha256,'a'.repeat(64));assert.equal(c.filters.filter(([,key,value])=>key==='entity_id'&&value===entity).length,2);assert.equal(c.signed,1);
});
test('missing evidence and out-of-scope assets never get a download URL',async()=>{
 for(const options of [{missing:true},{wrongProfile:true}]){const c=context(options);const response=await evidenceDownloadTicket(new Request('https://example.invalid'),'/api/evidence/'+id+'/download-ticket',entity,c);assert.equal(response.status,404);assert.equal(c.signed,0);}
});
test('invalid declared sizes and lookup errors fail closed',async()=>{
 for(const [options,status] of [[{size:51*1024*1024},409],[{error:true},503]]){const c=context(options);const response=await evidenceDownloadTicket(new Request('https://example.invalid'),'/api/evidence/'+id+'/download-ticket',entity,c);assert.equal(response.status,status);assert.equal(c.signed,0);}
});
test('unrelated paths and mutations are not handled by the read-only ticket contract',async()=>{
 const c=context();assert.equal(await evidenceDownloadTicket(new Request('https://example.invalid',{method:'POST'}),'/api/evidence/'+id+'/download-ticket',entity,c),null);assert.equal(await evidenceDownloadTicket(new Request('https://example.invalid'),'/api/other',entity,c),null);
});
