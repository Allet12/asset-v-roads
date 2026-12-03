import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {parseAssessedReport,assessedDistance,assessedGroups,filterAssessedRows,emptyAssessedFilters} from '../src/assessed-km.ts';
import {roadInventoryFacts} from '../src/road-inventory-facts.ts';
import {registerPayload} from '../src/register-fields.ts';
import {buildRoadDraft} from '../src/vendor/assessment-draft.mjs';
import {createApi} from '../src/api.ts';
const data={roads:{r1:{km:2,tag:'R1',surface:'Gravel Road'},r2:{km:null,tag:'R2'},r3:{km:0,tag:'R3'}},assessors:{u1:'Assessor'},records:[['r1','u1','2026-11-30T23:30:00Z','Earth Road'],['r1','u1','2026-12-01T09:00:00Z','Earth Road'],['r2',null,null,null],['r3','u1',null,'Paved']]};
test('assessment coverage counts repeated roads once, preserves known zero and reports missing lengths',()=>{
 const {rows}=parseAssessedReport(data);
 assert.deepEqual(assessedDistance(rows),{km:2,roads:2,assessments:4,missing:1});
 assert.equal(rows[0].day,'2026-12-01');assert.equal(rows[0].surface,'Earth');
 assert.equal(assessedGroups(rows,r=>r.surface).find(r=>r.label==='Earth').km,2);
 assert.equal(filterAssessedRows(rows,{...emptyAssessedFilters,assessorId:'__unassigned'}).length,1);
 assert.equal(filterAssessedRows(rows,{...emptyAssessedFilters,from:'2026-12-01',to:'2026-12-01'}).length,2);
});
test('reports reject malformed lengths and dates instead of showing fabricated coverage',()=>{
 for(const km of [-1,'2',NaN,Infinity])assert.throws(()=>parseAssessedReport({...data,roads:{...data.roads,r1:{km}}}));
 assert.throws(()=>parseAssessedReport({...data,records:[['r1','u1','bad date',null]]}));
 assert.throws(()=>parseAssessedReport({...data,records:[['r1',{},null,null]]}));
});
test('assessed kilometres use the existing authenticated read-only report endpoint',async()=>{
 const api=createApi({baseUrl:'https://example.invalid/functions/v1/asset-v-api',publicKey:'public'},async(url,options)=>{
  assert.match(url,/\/api\/reports\/assessed-km$/);assert.equal(options.headers.Authorization,'Bearer test-session');assert.equal(options.method,'GET');assert.equal(options.cache,'no-store');return new Response(JSON.stringify(data));
 });assert.equal((await api.assessedKm('test-session')).rows.length,4);
});
test('inventory facts retain recorded zero and distinguish approximate geometry from registered lengths',()=>{
 assert.equal(roadInventoryFacts({domain_metadata:{lengthKm:0,roadSurface:'Gravel'}}).length,'0 km');
 assert.equal(roadInventoryFacts({}).condition,'Not assessed');
 assert.equal(roadInventoryFacts({domain_metadata:{roadSurface:'Gravel'}}).surface,'Unpaved');
 const result=roadInventoryFacts({domain_metadata:{geometry:{type:'LineString',coordinates:[[29,-23],[29.001,-23]]}}});assert.match(result.length,/approx\. from map/);
});
test('new and legacy register subtypes are retained without converting source classifications',()=>{
 for(const [roadSurface,roadSurfaceSubtype] of [['Gravel','Gravel Road'],['Gravel','Earth Road'],['Paved','Flexible Pavement'],['Paved','Block pavement'],['Paved','Concrete pavement'],['Paved','Block Paved']]){
  const result=registerPayload({name:'Road',roadSurface,roadSurfaceSubtype},'road-linear');assert.equal(result.domainMetadata.roadSurfaceSubtype,roadSurfaceSubtype);
 }
 assert.throws(()=>registerPayload({name:'Road',roadSurface:'Paved',roadSurfaceSubtype:'Earth Road'},'road-linear'));
});
test('surface policies reject inappropriate coded gravel and block pavement ratings',()=>{
 const base={surface:'Gravel',surfaceSubtype:'Earth Road',observedAt:'2026-11-30',notes:'Observed earth road.',observations:{GRV_GRAVEL_QUALITY:{rating:'3'}},attributes:{}};
 assert.throws(()=>buildRoadDraft(base),/earth roads/);
 assert.throws(()=>buildRoadDraft({...base,surface:'Paved',surfaceSubtype:'Block pavement',observations:{PAV_POTHOLES:{degree:'1',extent:'1'}}}),/approved distress catalogue/);
 assert.equal(buildRoadDraft({...base,observations:{}}).surfaceSubtype,'Earth Road');
});
test('reference modules match the pinned read-only website source',async()=>{
 const manifest=JSON.parse(await readFile(new URL('../src/vendor/website-reference.json',import.meta.url),'utf8'));
 assert.equal(manifest.commit,'246dca21');
 for(const [file,expected] of Object.entries(manifest.files)){
  const local=await readFile(new URL('../src/vendor/'+file,import.meta.url));
  assert.equal(createHash('sha256').update(local).digest('hex'),expected);
 }
});
async function shellHarness(initial=new Map(),fetchFile=async()=>({ok:true,status:200,type:'basic',url:'https://app.example.invalid/missing.js'})){
 const listeners={},origin='https://app.example.invalid',cache={match:async path=>initial.get(path),put:async(path,response)=>initial.set(path,response)};
 const source=(await readFile(new URL('../scripts/offline-worker.template.js',import.meta.url),'utf8')).replace('__ASSETV_RELEASE__','test').replace('__ASSETV_ASSETS__',JSON.stringify(['/index.html','/missing.js']));
 const sandbox={URL,Set,AbortController,setTimeout,clearTimeout,Request:class extends Request{constructor(path,options){super(new URL(path,origin),options);}},self:{location:{origin},addEventListener:(type,fn)=>listeners[type]=fn},caches:{open:async()=>cache},fetch:fetchFile};
 vm.runInNewContext(source,sandbox);
 const message=async(type,url=origin+'/offline')=>{let result,work;listeners.message({data:{type},source:{url},ports:[{postMessage:value=>{result=value;}}],waitUntil:promise=>{work=promise;}});await work;return result;};
 return {message,initial};
}
test('offline repair fetches only missing public files, retries a transient failure and preserves healthy cache',async()=>{
 const initial=new Map([['/index.html',{ok:true,body:'healthy shell'}]]);let calls=0;
 const {message}=await shellHarness(initial,async request=>{assert.equal(request.credentials,'omit');assert.equal(request.redirect,'error');assert.equal(request.headers.has('authorization'),false);assert.equal(new URL(request.url).pathname,'/missing.js');if(++calls===1)throw Error('network unavailable');return {ok:true,status:200,type:'basic',url:request.url};});
 assert.equal((await message('ASSETV_SHELL_STATUS')).complete,false);
 const repaired=await message('ASSETV_SHELL_REPAIR');assert.equal(repaired.complete,true);assert.equal(calls,2);assert.equal(initial.get('/index.html').body,'healthy shell');
});
test('failed public source remains incomplete and cross-origin callers cannot start repairs',async()=>{
 let calls=0;const {message,initial}=await shellHarness(new Map([['/index.html',{ok:true}]]),async()=>{calls++;return {ok:false,status:404,type:'basic',url:'https://app.example.invalid/missing.js'};});
 assert.equal(await message('ASSETV_SHELL_REPAIR','https://other.invalid/offline'),undefined);assert.equal(calls,0);
 assert.equal((await message('ASSETV_SHELL_REPAIR')).complete,false);assert.equal(calls,1);assert.equal(initial.has('/missing.js'),false);
});
