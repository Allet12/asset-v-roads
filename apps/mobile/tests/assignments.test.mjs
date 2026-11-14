import test from 'node:test';
import assert from 'node:assert/strict';
import { createApi } from '../src/api.ts';
import { assignmentTransitions, canReadAssignments } from '../src/assignments.ts';
const id = '11111111-1111-4111-8111-111111111111';
const item = {id,asset_id:id,assignee_id:id,assigned_by:id,status:'Assigned',due_at:null,notes:null,created_at:'2026-11-13',updated_at:'2026-11-13'};
const config = {baseUrl:'https://example.invalid', publicKey:'public'};
const json = value => new Response(JSON.stringify(value));
test('assignments use bounded server pages scoped to the signed-in assignee', async () => {
 const api = createApi(config, async (url, options) => {
  assert.deepEqual(Object.fromEntries(new URL(url).searchParams), {mine:'1',limit:'25',offset:'25',status:'Returned'});
  assert.equal(options.headers.Authorization, 'Bearer session');
  return json({items:[{...item,status:'Returned',roadTag:'R1'}],total:26,limit:25,offset:25});
 });
 assert.equal((await api.assignments('session',25,'Returned')).items[0].roadTag,'R1');
});
test('assignment transitions preserve maker/assignee restrictions', () => {
 assert.deepEqual(assignmentTransitions('Field Verifier',id,item),['In Progress']);
 assert.deepEqual(assignmentTransitions('Field Verifier','other',item),[]);
 assert.deepEqual(assignmentTransitions('Administrator',id,item),['Cancelled']);
 assert.deepEqual(assignmentTransitions('Asset Manager',id,{...item,status:'In Progress'}),['Submitted']);
 assert.deepEqual(assignmentTransitions('Field Verifier',id,{...item,status:'Submitted'}),[]);
 assert.equal(canReadAssignments('Viewer'),false);
});
test('assignment mutation uses PATCH and validates the returned receipt', async () => {
 const api = createApi(config,async (url, options) => {
  assert.equal(url,config.baseUrl+'/api/road-field-assignments/'+id);
  assert.equal(options.method,'PATCH'); assert.deepEqual(JSON.parse(options.body),{status:'In Progress'});
  return json({assignment:{...item,status:'In Progress'}});
 });
 assert.equal((await api.updateAssignment('session',id,'In Progress')).status,'In Progress');
 const wrong = createApi(config, async () => json({assignment:{...item,status:'Assigned'}}));
 await assert.rejects(wrong.updateAssignment('session',id,'In Progress'),{code:'INVALID_RESPONSE'});
});
test('assignment server evidence requirement remains an error, not a successful submission', async () => {
 const api = createApi(config,async () => new Response(JSON.stringify({error:'PHOTO_EVIDENCED_TMH9_DRAFT_REQUIRED'}),{status:422}));
 await assert.rejects(api.updateAssignment('session',id,'Submitted'),{code:'PHOTO_EVIDENCED_TMH9_DRAFT_REQUIRED',status:422});
});
