import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildReassessment,reassessmentRange} from '../src/road-reassessment.ts';
import {validateFieldCapture} from '../src/field-capture.ts';
import {createApi} from '../src/api.ts';
import {notebookRecord} from '../src/notebook-model.ts';
const id='11111111-1111-4111-8111-111111111111';
const meta={roadSurface:'Gravel',roadSurfaceSubtype:'Earth Road',startKm:2,endKm:7};
const common={assessor:'Test assessor',observedAt:'2026-01-01',direction:'N',startKm:'2',endKm:'7',notes:'Observed on site'};
const paving={...common,changeExtent:'Full',surfaceSubtype:'Flexible Pavement',tmh18SurfaceType:'FLEX',lanes:'2',shoulders:'0',roadType:'S2U',terrain:'F'};
test('status observations cannot delete a road or silently perform a surface upgrade',()=>{
 const payload=buildReassessment('ROAD_STATUS_REASSESSMENT',{...common,segmentStatus:'9'},'road-linear',meta);assert.equal(payload.segmentStatus,'9');assert.equal(payload.newSurface,undefined);assert.equal(payload.gps,null);assert.equal(validateFieldCapture('ROAD_STATUS_REASSESSMENT',payload,'road-linear'),null);
 for(const status of ['5','clear','unknown'])assert.throws(()=>buildReassessment('ROAD_STATUS_REASSESSMENT',{...common,segmentStatus:status},'road-linear',meta));assert.throws(()=>buildReassessment('ROAD_STATUS_REASSESSMENT',{...common,segmentStatus:'1',startKm:'0'},'road-linear',meta),/within/);
});
test('paving retains source subtype, constrains partial ranges, dates, TMH18 codes and explicit zero shoulders',()=>{
 const payload=buildReassessment('ROAD_SURFACE_REASSESSMENT',paving,'road-linear',meta);assert.equal(payload.previousSubtype,'Earth Road');assert.equal(payload.shoulders,0);assert.equal(payload.previousSurface,'Gravel');assert.equal(payload.newSurface,'Paved');assert.equal(payload.tmh18SegmentStatus,'5');assert.equal(payload.baseDate,null);
 assert.deepEqual(reassessmentRange({lengthKm:3}),{startKm:0,endKm:3});assert.equal(reassessmentRange({geometry:{type:'LineString',coordinates:[[0,0],[1,1]]}}),null);
 for(const change of [{changeExtent:'Partial'},{startKm:'1'},{tmh18SurfaceType:'BLOC'},{surfaceDate:'2026-01-02'},{observedAt:'9999-01-01'},{lanes:'2.5'}])assert.throws(()=>buildReassessment('ROAD_SURFACE_REASSESSMENT',{...paving,...change},'road-linear',meta));
 assert.equal(buildReassessment('ROAD_SURFACE_REASSESSMENT',{...paving,changeExtent:'Partial',endKm:'4'},'road-linear',meta).endKm,4);assert.throws(()=>buildReassessment('ROAD_SURFACE_REASSESSMENT',paving,'road-linear',{...meta,roadSurface:'Paved'}));
});
test('paving requires a matching Delivered receipt with RRAMS confirmation; ordinary records remain staged',async()=>{
 const payload=buildReassessment('ROAD_SURFACE_REASSESSMENT',paving,'road-linear',meta),input={assetId:id,captureProfile:'road-linear',captureType:'ROAD_SURFACE_REASSESSMENT',payload,evidenceIds:[id],idempotencyKey:id};
 let status='Delivered',sync={roadId:id,roadVersion:2};const api=createApi({baseUrl:'https://example.invalid/functions/v1/asset-v-api',publicKey:'public'},async(_,options)=>{const sent=JSON.parse(options.body);assert.equal(sent.queueDelivery,false);assert.equal(sent.entityId,undefined);return new Response(JSON.stringify({capture:{id,asset_id:id,capture_type:input.captureType,idempotency_key:id,status},delivery:null,rramsSync:sync}));});
 assert.equal((await api.saveAssessment('session',input)).status,'Delivered');status='Staged';await assert.rejects(api.saveAssessment('session',input));status='Delivered';sync=null;await assert.rejects(api.saveAssessment('session',input));
});
test('reassessment encrypted drafts and frozen keys keep the original road binding and metadata',()=>{
 const data={kind:'assessment',assetId:id,assetTag:'ROAD-1',captureProfile:'road-linear',captureType:'ROAD_STATUS_REASSESSMENT',state:'Draft',updatedAt:'2026-01-01T12:00:00Z',form:{asset:{id,asset_tag:'ROAD-1',name:'Test',capture_profile:'road-linear',domain_metadata:meta},values:common,evidence:[],surface:'Gravel',attributes:{},observations:{}}};assert.equal(notebookRecord({id,generation:1,data}).data.form.asset.domain_metadata.startKm,2);
 data.state='Queued';assert.throws(()=>notebookRecord({id,generation:1,data}));
});
