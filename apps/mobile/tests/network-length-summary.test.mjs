import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApi} from '../src/api.ts';
import {parseNetworkLengthSummary,lengthLabel,orderedSubcategories} from '../src/network-length-summary.ts';
const row=(name,km,roadCount=1,withoutLength=0)=>({name,km,roadCount,withoutLength});
function fixture(){return {schemaVersion:1,unit:'km',totalKm:12.75,roadCount:5,withoutLength:1,surfaces:[
 {surface:'Paved',km:10.25,roadCount:3,withoutLength:1,subcategories:[row('Concrete',0,1,1),row('Flex Pave',8),row('Block Paved',2.25)]},
 {surface:'Gravel',km:2.5,roadCount:2,withoutLength:0,subcategories:[row('Lock',0,0),row('Reflect',0,0),row('Ashfield',0,0),row('Earth',2.5),row('Not specified',0)]},
 {surface:'Other',km:0,roadCount:0,withoutLength:0,subcategories:[row('Not specified',0,0)]},
 ]};}
test('length totals retain km, source precision and missing-length coverage independently of road counts',()=>{
 const result=parseNetworkLengthSummary(fixture());assert.equal(result.totalKm,12.75);assert.equal(result.roadCount,5);assert.equal(result.withoutLength,1);
 assert.equal(lengthLabel({km:result.totalKm,roadCount:5,withoutLength:1}),'12.750 km');
 assert.equal(lengthLabel({km:10756.402,roadCount:5,withoutLength:0}),'10,756.402 km');
 assert.equal(lengthLabel({km:9787.529,roadCount:5,withoutLength:0}),'9,787.529 km');
 assert.equal(lengthLabel({km:968.873,roadCount:5,withoutLength:0}),'968.873 km');
 assert.equal(lengthLabel({km:0,roadCount:3,withoutLength:3}),'— km');
 assert.match(lengthLabel({km:0,roadCount:0,withoutLength:0}),/^0[.,]000 km$/);
});
test('surface categories retain the website order without losing unexpected recorded subtypes',()=>{
 const result=parseNetworkLengthSummary(fixture());
 assert.deepEqual(orderedSubcategories(result.surfaces[0]).map(row=>row.name),['Block Paved','Flex Pave','Concrete']);
 assert.deepEqual(orderedSubcategories(result.surfaces[1]).map(row=>row.name),['Earth','Ashfield','Reflect','Lock','Not specified']);
 const surface={...result.surfaces[1],subcategories:[...result.surfaces[1].subcategories,row('Recorded legacy type',0,0)]};
 assert.equal(orderedSubcategories(surface).length,6);assert.equal(orderedSubcategories(surface).at(-1).name,'Not specified');
});
test('count-only, wrong-unit and malformed responses cannot be labelled kilometres',()=>{
 for(const mutate of [v=>{v.unit='segments';},v=>{delete v.totalKm;},v=>{v.totalKm='12.75';},v=>{v.totalKm=NaN;},v=>{v.surfaces[0].km=-1;},v=>{v.withoutLength=6;},v=>{v.surfaces[0].surface='Gravel';},v=>{v.surfaces[0].subcategories[0].name='Flex Pave';}]){
  const value=fixture();mutate(value);assert.throws(()=>parseNetworkLengthSummary(value),{code:'INVALID_RESPONSE'});
 }
});
test('all surface/subcategory lengths, road totals and unknown lengths must reconcile',()=>{
 for(const mutate of [v=>{v.totalKm++;},v=>{v.roadCount++;},v=>{v.withoutLength--;},v=>{v.surfaces[0].subcategories[1].km++;},v=>{v.surfaces[0].subcategories[0].roadCount++;},v=>{v.surfaces[0].subcategories[0].withoutLength=0;}]){
  const value=fixture();mutate(value);assert.throws(()=>parseNetworkLengthSummary(value),{code:'INVALID_RESPONSE'});
 }
});
test('verified empty networks are zero, while fully unknown lengths are not displayed as zero',()=>{
 const value=fixture();value.totalKm=0;value.roadCount=0;value.withoutLength=0;
 for(const surface of value.surfaces){surface.km=0;surface.roadCount=0;surface.withoutLength=0;for(const sub of surface.subcategories){sub.km=0;sub.roadCount=0;sub.withoutLength=0;}}
 assert.equal(parseNetworkLengthSummary(value).totalKm,0);
 const unknown=fixture();unknown.totalKm=0;unknown.withoutLength=unknown.roadCount;
 for(const surface of unknown.surfaces){surface.km=0;surface.withoutLength=surface.roadCount;for(const sub of surface.subcategories){sub.km=0;sub.withoutLength=sub.roadCount;}}
 const parsed=parseNetworkLengthSummary(unknown);assert.equal(lengthLabel({...parsed,km:parsed.totalKm}),'— km');
});
test('summary fetch uses one authenticated aggregate request and never downloads register pages',async()=>{
 const api=createApi({baseUrl:'https://example.invalid/functions/v1/asset-v-api',publicKey:'public'},async(url,options)=>{
  assert.equal(url,'https://example.invalid/functions/v1/asset-v-road-network-summary');assert.equal(options.headers.Authorization,'Bearer session');assert.equal(options.body,undefined);
  return new Response(JSON.stringify(fixture()));
 });assert.equal((await api.networkLengthSummary('session')).totalKm,12.75);
});
test('unavailable server totals remain an error rather than a zero-length network',async()=>{
 const api=createApi({baseUrl:'https://example.invalid/functions/v1/asset-v-api',publicKey:'public'},async()=>new Response(JSON.stringify({error:'NETWORK_LENGTHS_UNAVAILABLE'}),{status:503}));
 await assert.rejects(api.networkLengthSummary('session'),{code:'NETWORK_LENGTHS_UNAVAILABLE'});
});
test('summary failures distinguish a database/auth failure from a missing or broken endpoint',async()=>{
 for(const [status,body,code] of [[503,{error:'AUTH_UNAVAILABLE'},'AUTH_UNAVAILABLE'],[500,{code:'BOOT_ERROR',message:'private internals'},'BOOT_ERROR'],[404,{code:'NOT_FOUND'},'NOT_FOUND'],[403,{error:'ORIGIN_NOT_ALLOWED'},'ORIGIN_NOT_ALLOWED']]){
  const api=createApi({baseUrl:'https://example.invalid/functions/v1/asset-v-api',publicKey:'public'},async()=>new Response(JSON.stringify(body),{status}));
  await assert.rejects(api.networkLengthSummary('session'),error=>error.code===code&&error.status===status&&!error.message.includes('private'));
 }
});
test('unknown/HTML gateway errors never expose raw response text or credentials',async()=>{
 for(const body of [JSON.stringify({error:'PRIVATE_VALUE',message:'PRIVATE_VALUE'}),'<html>PRIVATE_VALUE</html>']){
  const api=createApi({baseUrl:'https://example.invalid/functions/v1/asset-v-api',publicKey:'public'},async()=>new Response(body,{status:502}));
  await assert.rejects(api.networkLengthSummary('session'),error=>error.code==='NETWORK_LENGTHS_UNAVAILABLE'&&error.status===502&&!error.message.includes('PRIVATE_VALUE'));
 }
});
test('HTTP 401 remains an expired-session result even with a contradictory error body',async()=>{
 const api=createApi({baseUrl:'https://example.invalid/functions/v1/asset-v-api',publicKey:'public'},async()=>new Response(JSON.stringify({error:'FORBIDDEN'}),{status:401}));
 await assert.rejects(api.networkLengthSummary('session'),{code:'UNAUTHENTICATED',status:401});
});
test('a successful HTTP response with invalid JSON is distinguished from a connection failure',async()=>{
 const api=createApi({baseUrl:'https://example.invalid/functions/v1/asset-v-api',publicKey:'public'},async()=>new Response('<html>not summary data</html>',{status:200}));
 await assert.rejects(api.networkLengthSummary('session'),{code:'INVALID_RESPONSE',status:200});
});
