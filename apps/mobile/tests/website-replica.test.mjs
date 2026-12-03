import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clearRemoteCache,cachedRemote,readRemote,primeRemote,invalidateRemoteCache} from '../src/remote-cache.ts';
import {preloadLanding} from '../src/landing-preload.ts';
import {rememberedSession,validRememberedSession,SESSION_LIFETIME} from '../src/session-lifetime.ts';
import {purposeRoads} from '../src/map-purpose.ts';
import {createSpatialApi} from '../src/spatial-api.ts';
import {createApi} from '../src/api.ts';
const user={id:'11111111-1111-4111-8111-111111111111',email:'test@example.invalid',role:'Field Verifier',permissions:[],displayName:'Test',mustChangePassword:false};
test('kilometres save before a slow map settles, and map failure cannot discard successful responses',async()=>{
 let rejectMap,savedLength;const saved=new Promise(resolve=>savedLength=resolve),published=[];
 const preload=preloadLanding({lengths:async()=>({km:25}),dashboard:async()=>({entity:'one'}),overview:()=>new Promise((_,reject)=>rejectMap=reject)},async(key,value)=>{published.push([key,value]);if(key==='lengths')savedLength();},()=>true);
 await saved;assert.deepEqual(published.find(([key])=>key==='lengths'),['lengths',{km:25}]);rejectMap(Error('Map unavailable'));const results=await preload;assert.equal(results.filter(row=>row.status==='fulfilled').length,2);assert.equal(results.filter(row=>row.status==='rejected').length,1);
 let finish,valid=true;const work=preloadLanding({lengths:()=>new Promise(resolve=>finish=resolve)},async()=>{throw Error('Old session cannot save');},()=>valid);valid=false;finish({km:99});assert.equal((await work)[0].status,'fulfilled');
});
test('a mutation retains displayed totals but makes them stale and rejects old in-flight cache refill',async()=>{
 clearRemoteCache();primeRemote('one','lengths',{km:10},Date.now());let finish;const old=readRemote('one','lengths',()=>new Promise(resolve=>finish=resolve),true);
 invalidateRemoteCache();assert.deepEqual(cachedRemote('one','lengths'),{data:{km:10},at:0});finish({km:11});await old;assert.equal(cachedRemote('one','lengths').data.km,10);
 let calls=0;await readRemote('one','lengths',async()=>{calls++;return {km:12};});assert.equal(calls,1);assert.equal(cachedRemote('one','lengths').data.km,12);clearRemoteCache();assert.equal(cachedRemote('one','lengths'),undefined);
});
test('remembered sessions retain the original 12-hour boundary and reject another project or changed clock',()=>{
 const issued=1_000_000,record=rememberedSession('project',{sessionToken:'verified-session',user},issued);
 assert.equal(SESSION_LIFETIME,12*60*60*1000);
 assert.ok(validRememberedSession(record,'project',issued+SESSION_LIFETIME-1));
 assert.equal(validRememberedSession(record,'project',issued+SESSION_LIFETIME),false);
 assert.equal(validRememberedSession(record,'other',issued+1),false);
 assert.equal(validRememberedSession(record,'project',issued-1),false);
 assert.equal(validRememberedSession({...record,expiresAt:record.expiresAt+1},'project',issued+1),false);
 assert.equal(record.password,undefined);
});
test('repeated landing reads share one request and remain isolated by authenticated token',async()=>{
 clearRemoteCache();let calls=0,finish;const load=()=>{calls++;return new Promise(resolve=>{finish=resolve;});};
 const a=readRemote('one','lengths',load),b=readRemote('one','lengths',load);assert.equal(calls,1);
 finish({km:20});assert.deepEqual(await a,await b);assert.equal(cachedRemote('two','lengths'),undefined);
 assert.deepEqual(await readRemote('one','lengths',()=>{throw Error('Duplicate request');}),{km:20});
});
test('refresh failures retain the last real response while clearing a session prevents in-flight refill',async()=>{
 clearRemoteCache();primeRemote('one','summary',{total:10},Date.now()-200000);
 await assert.rejects(readRemote('one','summary',async()=>{throw Error('Offline');}),/Offline/);
 assert.deepEqual(cachedRemote('one','summary').data,{total:10});
 let finish;const pending=readRemote('one','roads',()=>new Promise(resolve=>{finish=resolve;}));clearRemoteCache();finish({items:[1]});await pending;
 assert.equal(cachedRemote('one','roads'),undefined);assert.equal(cachedRemote('one','summary'),undefined);
});
test('progress and condition maps retain separate source meanings, including historical conditions and unknown condition',()=>{
 const feature=(id,assessmentProgress,condition)=>({id,name:id,assessmentProgress,condition,capture_profile:'road-linear',domain_metadata:{roadSurface:'Gravel',geometry:{type:'LineString',coordinates:[[29,-23],[29.01,-23.01]]}}});
 const features=[feature('done','assessed','Good'),feature('waiting','not_assessed','Poor'),feature('unknown','unknown','Very good'),feature('missing','assessed','Not recorded')];
 const progress=purposeRoads(features,'progress'),condition=purposeRoads(features,'condition');
 assert.equal(progress.lines.length,4);assert.deepEqual(condition.lines.map(line=>line.feature.id),['done','waiting','unknown','missing']);
 assert.equal(condition.lines[0].style.inner,'#84CC16');assert.equal(condition.lines[1].style.inner,'#F97316');assert.equal(condition.lines[3].style.inner,'#94A3B8');
 assert.equal(progress.lines.find(line=>line.feature.id==='waiting').style.progress,'not_assessed');
});
test('black trail uses only supplied saved intervals on a registered road and never GPS movement or another unmarked road',()=>{
 const road={id:'r',capture_profile:'road-linear',assessmentProgress:'assessed',domain_metadata:{startKm:0,endKm:2,roadSurface:'Gravel',geometry:{type:'LineString',coordinates:[[29,-23],[29.02,-23.01]]}},myAssessmentSegments:[{startKm:.5,endKm:1}]};
 const result=purposeRoads([road],'progress','all','all','all',true),trail=result.lines.filter(line=>line.style.inner==='#111111');
 assert.equal(trail.length,1);assert.ok(trail[0].coordinates[0].longitude>29);assert.ok(trail[0].coordinates.at(-1).longitude<29.02);
 assert.equal(purposeRoads([{...road,myAssessmentSegments:undefined}],'progress','all','all','all',true).lines.filter(line=>line.style.inner==='#111111').length,0);
 assert.equal(purposeRoads([{...road,myAssessmentSegments:[{startKm:-1,endKm:3}]}],'progress','all','all','all',true).lines.filter(line=>line.style.inner==='#111111').length,0);
 assert.equal(purposeRoads([road],'progress','all','all','all',false).lines.filter(line=>line.style.inner==='#111111').length,0);
});
test('personal progress uses the existing authenticated aggregate and requests no other assessor or road register',async()=>{
 const calls=[],valid={mode:'my-assessment-summary',totalKm:1.5,roadCount:1,sectionCount:2,excludedCaptures:0};
 const client=createSpatialApi({baseUrl:'https://fixture.supabase.co/functions/v1/asset-v-api',publicKey:'public'},async(url,options)=>{calls.push({url:String(url),options});return Response.json(valid);});
 assert.deepEqual(await client.myAssessedSummary('session'),{totalKm:1.5,roadCount:1,sectionCount:2,excludedCaptures:0,historyData:null});
 assert.equal(calls.length,1);assert.equal(new URL(calls[0].url).search,'?myAssessedKm=1');assert.equal(calls[0].options.headers.Authorization,'Bearer session');
 const invalid=createSpatialApi({baseUrl:'https://fixture.supabase.co/functions/v1/asset-v-api',publicKey:'public'},async()=>Response.json({...valid,totalKm:'1.5'}));await assert.rejects(invalid.myAssessedSummary('session'),error=>error.code==='INVALID_RESPONSE');
});
test('dashboard, notebook identity and verification policy share an in-flight application read without caching authentication',async()=>{
 let calls=0,finish;const app={entity:{id:'11111111-1111-4111-8111-111111111111',name:'Fixture'},counts:{assets:1},verificationPolicy:{offlineAllowed:true,gpsAccuracyMaxM:50,evidenceRequired:true}};
 const client=createApi({baseUrl:'https://fixture.invalid/api',publicKey:'public'},async()=>{calls++;return new Promise(resolve=>{finish=()=>resolve(Response.json(app));});});
 const dashboard=client.dashboard('same'),workspace=client.workspace('same'),policy=client.verificationPolicy('same');assert.equal(calls,1);finish();assert.equal((await dashboard).counts.assets,1);assert.equal((await workspace).name,'Fixture');assert.equal((await policy).gpsAccuracyMaxM,50);
 const fresh=client.workspace('same');assert.equal(calls,2);finish();await fresh;
});
