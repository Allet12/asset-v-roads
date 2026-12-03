import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NATIONAL_BOUNDS,MAX_MAP_FEATURES,moveMapBounds,mapProjection,appendMapPage,drawableRoads,sameMapBounds,mapZoom} from '../src/network-map-model.ts';
import {readCapturePage,readStructuresPage} from '../src/linked-road-records.ts';
import {buildRoadContext,contextValues,preserveSpecialisedObservations} from '../src/assessment-context.ts';
import {assessmentAttribution} from '../src/vendor/assessment-attribution.mjs';
import {groupAsset360Records} from '../src/vendor/asset360-linked-core.mjs';
import {asset360TrafficObservations} from '../src/vendor/asset360-traffic-core.mjs';
import {readOnlyRoadReference,tmh9FieldValueRows} from '../src/vendor/tmh9-complete-record.mjs';
import {createApi} from '../src/api.ts';
const roadId='11111111-1111-4111-8111-111111111111',captureId='22222222-2222-4222-8222-222222222222',otherId='33333333-3333-4333-8333-333333333333';
const capture={id:captureId,asset_id:roadId,capture_type:'TMH9_VISUAL_DRAFT',payload:{surface:'Paved',ratings:[{code:'PAV_POTHOLES',degree:0,extent:0}],attributes:{}},status:'Staged'};
const feature={id:roadId,asset_tag:'R1',name:'Recorded road',condition:'Good',domain_metadata:{roadSurface:'Gravel',roadSurfaceSubtype:'Earth Road',geometry:{type:'LineString',coordinates:[[29,-23],[29.01,-23.01]]}}};
const page=features=>({mode:'features',features,total:features.length,clusters:[],nextCursor:null});
test('map pan/zoom stays finite and inside valid geographic bounds',()=>{
 const original={...NATIONAL_BOUNDS};const zoom=moveMapBounds(original,0,0,.5);
 assert.equal(zoom.east-zoom.west,(original.east-original.west)/2);assert.ok(mapZoom(zoom)>mapZoom(original));assert.deepEqual(original,NATIONAL_BOUNDS);
 for(const direction of [[1e9,1e9],[-1e9,-1e9]]){const moved=moveMapBounds(original,...direction);assert.ok(moved.west>=-180&&moved.east<=180&&moved.south>=-84&&moved.north<=84);}
 assert.throws(()=>moveMapBounds(original,NaN,0));assert.throws(()=>moveMapBounds(original,0,0,-1));
 assert.ok(sameMapBounds(original,{...original,east:original.east+1e-8}));
});
test('geometry projection round trips actual coordinates without synthesising geometry',()=>{
 const projection=mapProjection(NATIONAL_BOUNDS,900,480),point={latitude:-23,longitude:29};
 const pixel=projection.point(point),back=projection.coordinate(pixel.x,pixel.y);
 assert.ok(Math.abs(back.latitude-point.latitude)<1e-9);assert.ok(Math.abs(back.longitude-point.longitude)<1e-9);
 assert.equal(drawableRoads([{...feature,domain_metadata:{}}]).lines.length,0);
});
test('website map colours keep surface separate from known and unknown assessment progress',()=>{
 const unknown=drawableRoads([feature]).lines[0];assert.equal(unknown.style.outer,'#94A3B8');assert.equal(unknown.style.inner,'#6B7280');
 assert.equal(drawableRoads([{...feature,assessmentProgress:'assessed'}]).lines[0].style.outer,'#16A34A');
 assert.equal(drawableRoads([{...feature,assessmentProgress:'not_assessed'}]).lines[0].style.outer,'#FACC15');
 assert.equal(drawableRoads([feature],'paved').lines.length,0);assert.equal(drawableRoads([feature],'gravel','earth').lines.length,1);
 assert.equal(drawableRoads([feature],'all','all','not_assessed').lines.length,0);
 const generic={...feature,domain_metadata:{...feature.domain_metadata,roadSurface:'Paved',roadSurfaceSubtype:''}};
 assert.equal(drawableRoads([generic],'paved','flex').lines.length,0);
});
test('map pagination deduplicates records and enforces a device rendering budget',()=>{
 assert.equal(appendMapPage(page([feature]),page([feature])).features.length,1);
 const rows=Array.from({length:MAX_MAP_FEATURES+2},(_,i)=>({...feature,id:String(i)}));
 assert.equal(appendMapPage(page([]),page(rows)).features.length,MAX_MAP_FEATURES);
 const result=drawableRoads([feature],'all','all','all',1);assert.equal(result.lines.length,0);assert.equal(result.omitted,1);
});
test('linked capture pages reject cross-road and duplicate identities, retaining page semantics on older services',()=>{
 const response={offset:0,limit:25,items:[capture]};assert.equal(readCapturePage(response,roadId,0,'TMH9_VISUAL_DRAFT').items[0].id,captureId);
 assert.throws(()=>readCapturePage({...response,items:[{...capture,asset_id:otherId}]},roadId,0,'TMH9_VISUAL_DRAFT'));
 assert.throws(()=>readCapturePage({...response,items:[capture,capture]},roadId,0,'TMH9_VISUAL_DRAFT'));
 const mixed=Array.from({length:25},(_,i)=>({...capture,id:'aaaaaaaa-aaaa-4aaa-8aaa-'+String(i).padStart(12,'0'),capture_type:'TRAFFIC_COUNT'}));
 const result=readCapturePage({...response,items:mixed},roadId,0,'TMH9_VISUAL_DRAFT');assert.equal(result.items.length,0);assert.equal(result.hasNext,true);
});
test('related structures require a genuine parent link and preserve truncated and changed-page semantics',()=>{
 const structure={id:otherId,asset_tag:'B1',name:'Recorded bridge',capture_profile:'civil-structure',parent_asset_id:roadId,domain_metadata:{}};
 const response={items:[structure],offset:0,limit:25,total:1,truncated:false};
 assert.equal(readStructuresPage(response,roadId,'R1',0).items.length,1);
 assert.equal(readStructuresPage({...response,items:[{...structure,parent_asset_id:null,domain_metadata:{parentRoadId:'R1'}}]},roadId,'R1',0).items.length,1);
 assert.throws(()=>readStructuresPage({...response,items:[{...structure,parent_asset_id:otherId}]},roadId,'R1',0));
 assert.equal(readStructuresPage({...response,items:[],offset:25,total:0},roadId,'R1',25).hasNext,false);
 assert.equal(readStructuresPage({...response,total:null,truncated:true},roadId,'R1',0).total,null);
});
test('selected-road API reads are authenticated, bounded and never accept a municipality override',async()=>{
 const api=createApi({baseUrl:'https://example.invalid/functions/v1/asset-v-api',publicKey:'public'},async(url,options)=>{
  const parsed=new URL(url);assert.equal(parsed.searchParams.get('limit'),'25');assert.equal(options.headers.Authorization,'Bearer session');assert.equal(options.method,'GET');assert.equal(parsed.searchParams.has('entityId'),false);
  return new Response(JSON.stringify({offset:0,limit:25,items:[capture]}));
 });assert.equal((await api.linkedCapturePage('session',roadId,'TMH9_VISUAL_DRAFT')).items.length,1);
 await assert.rejects(api.linkedCapturePage('session',roadId,'invented'));
});
test('authenticated identity is never inferred from a field-entered inspector name',()=>{
 assert.equal(assessmentAttribution({...capture,payload:{inspector:'Pretend administrator'}}).assessorUserId,null);
 const attributed=assessmentAttribution({...capture,captured_by:otherId,captured_by_name:'Registered assessor',payload:{inspector:'Other name'}});
 assert.equal(attributed.assessorDisplay,'Registered assessor');assert.equal(attributed.assessorUserId,otherId);
});
test('history joins decisions only to the selected road and never promotes an unofficial result',()=>{
 const reviews=[{asset_id:otherId,draft_id:captureId,decision:'Approved',official:true,index_value:90},{asset_id:roadId,draft_id:captureId,decision:'Approved',official:false,index_value:80}];
 const grouped=groupAsset360Records(roadId,[capture,{...capture,asset_id:otherId}],reviews);
 assert.equal(grouped.assessments.length,1);assert.equal(grouped.latestOfficial,null);assert.equal(grouped.assessments[0].review.index_value,80);
});
test('saved assessment-time context takes precedence over current register values and retains explicit zero',()=>{
 const asset={name:'Road',domainMetadata:{widthM:8}},record={...capture.payload,roadContext:{roadWidthM:4,lengthKm:0}};
 const reference=readOnlyRoadReference(asset,record);assert.equal(reference.source,'Saved assessment road details');assert.equal(reference.rows.find(r=>r.key==='roadWidthM').value,'4');
 assert.equal(reference.rows.find(r=>r.key==='lengthKm').value,'0');
 assert.match(readOnlyRoadReference(asset).source,/Current register/);
 assert.equal(tmh9FieldValueRows(capture.payload).find(r=>r.key==='potholes_deg')?.value??tmh9FieldValueRows(capture.payload).find(r=>r.label.includes('Potholes')&&r.label.includes('degree'))?.value,'0');
});
test('road context uses source ranges, preserves blanks and never derives length from a segment count',()=>{
 const values=contextValues({name:'Source road',domain_metadata:{widthM:4,laneCount:2}});
 assert.equal(values.lengthKm,'');assert.equal(values.roadWidthM,'4');
 const built=buildRoadContext({...values,lengthKm:'0',longitudinalSlopePercent:'-4',dustinessDegree:'1'});
 assert.equal(built.lengthKm,0);assert.equal(built.crossfallPercent,null);assert.equal(built.longitudinalSlopePercent,-4);
 for(const change of [{laneCount:'0'},{roadWidthM:'101'},{crossfallPercent:'31'},{gradientClass:'invented'},{dustinessDegree:'6'}])assert.throws(()=>buildRoadContext({...values,...change}));
 assert.throws(()=>buildRoadContext(values,{unsupportedEngineeringField:1}));
});
test('amendments preserve specialised observations and do not silently change their surface',()=>{
 const original={surface:'Paved',surfaceSubtype:'Block pavement',ratings:[],surfaceObservations:[{code:'BLK_POTHOLES',degree:0,extent:0}],surfaceDetails:{blockThicknessMm:80}};
 const result=preserveSpecialisedObservations({surface:'Paved',surfaceSubtype:'Block pavement',ratings:[],notes:'Updated factual note'},original);
 assert.deepEqual(result.surfaceObservations,original.surfaceObservations);assert.deepEqual(result.surfaceDetails,original.surfaceDetails);
 assert.throws(()=>preserveSpecialisedObservations({surface:'Gravel',surfaceSubtype:'Earth Road',ratings:[]},original));
 assert.throws(()=>preserveSpecialisedObservations({surface:'Paved',ratings:[]},{surface:'Paved',ratings:[{code:'UNKNOWN_LEGACY',degree:1}]}));
 assert.doesNotThrow(()=>preserveSpecialisedObservations({surface:'Paved',ratings:[]},capture.payload));
});
test('traffic observations preserve zero, never extrapolate AADT and exclude superseded field counts',()=>{
 const counts=Object.fromEntries(['cars','lightDelivery','motorcycles','minibusTaxis','buses','trucksShort','trucksMedium','trucksLong','animalDrawn','nmt'].map(key=>[key,0]));
 const traffic={...capture,capture_type:'TRAFFIC_COUNT',payload:{countDate:'2026-12-01',durationHours:1,counts},status:'Staged'};
 assert.equal(asset360TrafficObservations(roadId,{captures:[traffic]})[0].total,0);
 assert.equal(asset360TrafficObservations(roadId,{captures:[{...traffic,payload:{...traffic.payload,counts:{...counts,cars:null}}}]})[0].total,null);
 assert.equal(asset360TrafficObservations(roadId,{captures:[{...traffic,status:'Superseded'}]}).length,0);
 assert.equal(asset360TrafficObservations(roadId,{captures:[traffic]})[0].aadt,undefined);
});
