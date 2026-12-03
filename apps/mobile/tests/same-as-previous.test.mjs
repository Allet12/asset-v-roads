import {test} from 'node:test';
import assert from 'node:assert/strict';
import {previousInspectionForm,newestPrevious} from '../src/same-as-previous.ts';
import {descriptor} from '../src/vendor/assessment-draft.mjs';
import {createApi} from '../src/api.ts';
const id='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const previous={assetId:other,capturedAt:'2026-12-01T12:00:00Z',payload:{format:'RISKGRID_TMH9_VISUAL_DRAFT_V1',surface:'Gravel',surfaceSubtype:'Gravel Road',observedAt:'2026-11-30',startKm:0,endKm:99,notes:'Review these actual observations',ratings:[],attributes:{},roadContext:{roadName:'Old road',municipality:'Old municipality',ward:'Old ward',roadWidthM:4},position:{latitude:1,longitude:2},evidenceIds:[other],engineeringApproval:true}};
const asset={id,name:'New road',domain_metadata:{roadSurface:'Gravel',roadSurfaceSubtype:'Earth Road',startKm:3,endKm:6,municipality:'New municipality',ward:'New ward'}};
test('Same as prev starts a new date and target road range, with no old evidence, GPS, receipt or engineering approval',()=>{
 const form=previousInspectionForm(asset,previous,'2026-12-02');assert.equal(form.values.observedAt,'2026-12-02');assert.equal(form.values.startKm,'3');assert.equal(form.values.endKm,'6');assert.equal(form.values.notes,previous.payload.notes);assert.equal(form.roadContextOriginal.roadName,'New road');assert.equal(form.roadContextOriginal.municipality,'New municipality');assert.equal(form.roadContextOriginal.roadWidthM,4);assert.deepEqual(form.evidence,[]);assert.equal(form.position,undefined);assert.equal(form.engineeringApproval,undefined);assert.equal(form.receipt,undefined);
});
test('previous ratings cannot cross paved/unpaved catalogues; matching source codes preserve valid recorded zero',()=>{
 const item=descriptor('Gravel').items.find(item=>item.kind==='de'),prior={...previous,payload:{...previous.payload,ratings:[{code:item.code,degree:0,extent:0}]}};
 const same=previousInspectionForm(asset,prior);assert.equal(same.values.surfaceSubtype,'Gravel Road');assert.deepEqual(same.observations[item.code],{degree:'0',extent:'0'});
 const paved=previousInspectionForm({...asset,domain_metadata:{...asset.domain_metadata,roadSurface:'Paved',roadSurfaceSubtype:'Flexible Pavement'}},prior);assert.equal(paved.values.surfaceSubtype,'Flexible Pavement');assert.deepEqual(paved.observations,{});assert.deepEqual(paved.specialResponses,{});
});
test('latest source record is chosen by timestamp, excluding unrelated and invalid history',()=>{
 assert.equal(newestPrevious([{...previous,capturedAt:'not a date'},{...previous,payload:{format:'OTHER'}},previous,{...previous,capturedAt:'2026-12-02T12:00:00Z'}]).capturedAt,'2026-12-02T12:00:00Z');
});
test('previous inspection API uses mine=1, bounds history and rejects another assessor instead of copying their observations',async()=>{
 let capturedBy=id;const api=createApi({baseUrl:'https://example.invalid/functions/v1/asset-v-api',publicKey:'public'},async(url,options)=>{const q=new URL(url).searchParams;assert.equal(q.get('mine'),'1');assert.equal(q.get('captureType'),'TMH9_VISUAL_DRAFT');assert.equal(q.get('limit'),'100');assert.equal(q.has('entityId'),false);assert.equal(options.headers.Authorization,'Bearer session');return new Response(JSON.stringify({items:[{id,asset_id:id,captured_by:capturedBy,capture_type:'TMH9_VISUAL_DRAFT',capture_profile:'road-linear',status:'Staged',idempotency_key:id,updated_at:previous.capturedAt,captured_at:previous.capturedAt,source_context:{},evidence_ids:[],payload:previous.payload}]}));});
 assert.equal((await api.previousTmh9('session',id)).length,1);capturedBy=other;await assert.rejects(api.previousTmh9('session',id));
});
