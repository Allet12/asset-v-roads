import test from 'node:test';
import assert from 'node:assert/strict';
import { createApi } from '../src/api.ts';
import { makeFieldPayload, trafficClasses } from '../src/assessment-fields.ts';
import { buildRoadDraft, descriptor } from '../src/vendor/assessment-draft.mjs';
const date = new Date().toISOString().slice(0,10);
const id='11111111-1111-4111-8111-111111111111';
const traffic={countDate:date,counter:'Inspector',station:'A',method:'Manual',direction:'Both directions',durationHours:'2',expansionFactor:'',...Object.fromEntries(trafficClasses.map(([key])=>['count_'+key,'0']))};
test('traffic requires every observed class; explicit zero survives and blank factor stays null',()=>{
 const payload=makeFieldPayload('TRAFFIC_COUNT',traffic,'road-linear');
 assert.equal(payload.counts.cars,0);assert.equal(payload.expansionFactor,null);
 assert.equal(payload.durationHours,2);
 assert.throws(()=>makeFieldPayload('TRAFFIC_COUNT',{...traffic,count_cars:''},'road-linear'),/Blank is not zero/);
 assert.throws(()=>makeFieldPayload('TRAFFIC_COUNT',{...traffic,count_cars:'1.2'},'road-linear'));
 assert.throws(()=>makeFieldPayload('TRAFFIC_COUNT',traffic,'civil-structure'));
});
test('signs use genuine device coordinates together with provenance',()=>{
 const position={latitude:-23,longitude:29,accuracyM:4,capturedAt:new Date().toISOString(),source:'device-geolocation'};
 const values={surveyedAt:date,signCode:'R1',category:'Regulatory',side:'Left',condition:'Good',retroreflectivity:'Not checked',chainageKm:''};
 const payload=makeFieldPayload('ROAD_SIGN',values,'road-linear',position);
 assert.equal(payload.latitude,-23);assert.equal(payload.position.accuracyM,4);assert.equal(payload.chainageKm,null);
 assert.equal(makeFieldPayload('ROAD_SIGN',values,'road-linear').latitude,null);
});
test('TMH19 uninspected items cannot accidentally carry DERU values',()=>{
 const values={inspectedAt:date,inspector:'Inspector',structureType:'Bridge',item:'Deck',assessmentState:'Not inspected',degree:'4',extent:'4',relevancy:'4',urgency:'3'};
 const payload=makeFieldPayload('TMH19_STRUCTURE_INSPECTION',values,'civil-structure');
 for(const key of ['degree','extent','relevancy','urgency'])assert.equal(payload[key],null);
 const zero=makeFieldPayload('TMH19_STRUCTURE_INSPECTION',{...values,assessmentState:'Assessed',degree:'0'},'civil-structure');
 assert.equal(zero.degree,0);assert.equal(zero.extent,null);
 assert.throws(()=>makeFieldPayload('TMH19_STRUCTURE_INSPECTION',{...values,assessmentState:'Assessed',degree:'2',extent:''},'civil-structure'));
 assert.throws(()=>makeFieldPayload('TMH19_STRUCTURE_INSPECTION',values,'road-linear'));
});
test('TMH9 uses the website catalogue and rating conversion without calculating an index',()=>{
 assert.equal(descriptor('Paved').items.length,23);assert.equal(descriptor('Gravel').items.length,16);
 const base={surface:'Paved',observedAt:date,startKm:'0',endKm:'1',notes:'Observed dry road surface.',observations:{PAV_OPC:{rating:'1'},PAV_POTHOLES:{degree:'0',extent:'0'}},attributes:{SURFACE:'AC'}};
 const draft=buildRoadDraft(base);
 assert.deepEqual(draft.ratings.find(row=>row.code==='PAV_OPC'),{code:'PAV_OPC',degree:0,extent:0});
 assert.equal(draft.startKm,0);assert.equal(draft.vci,undefined);
 assert.throws(()=>buildRoadDraft({...base,observations:{PAV_POTHOLES:{degree:'2',extent:''}}}));
 assert.throws(()=>buildRoadDraft({...base,attributes:{SURFACE:'invented'}}));
});
test('assessment saves are staged with no engineering delivery or approval',async()=>{
 const config={baseUrl:'https://example.invalid',publicKey:'public'};
 const input={assetId:id,captureProfile:'road-linear',captureType:'TRAFFIC_COUNT',payload:makeFieldPayload('TRAFFIC_COUNT',traffic,'road-linear'),evidenceIds:[id],idempotencyKey:id};
 const api=createApi(config,async(url,options)=>{
  assert.equal(url,config.baseUrl+'/api/domain-captures');
  const body=JSON.parse(options.body);assert.equal(body.queueDelivery,false);assert.equal(body.externalSystem,undefined);assert.equal(body.assetNature,'Immovable');assert.deepEqual(body.evidenceIds,[id]);
  return new Response(JSON.stringify({capture:{id,asset_id:id,capture_type:input.captureType,idempotency_key:id,status:'Staged'},delivery:null}));
 });
 assert.equal((await api.saveAssessment('session',input)).status,'Staged');
 const wrong=createApi(config,async()=>new Response(JSON.stringify({capture:{id,asset_id:'other',capture_type:input.captureType,idempotency_key:id,status:'Staged'}})));
 await assert.rejects(wrong.saveAssessment('session',input),{code:'INVALID_RESPONSE'});
});
