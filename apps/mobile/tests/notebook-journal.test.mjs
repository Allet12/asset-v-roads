import test from 'node:test';
import assert from 'node:assert/strict';
import { recoverPrivateJournals } from '../src/notebook-journal.ts';
const entry=(id,generation,data={blank:''})=>({id,open:async()=>({id,generation,data})});
test('a partial new encrypted journal retains the previous authenticated generation',async()=>{
 const result=await recoverPrivateJournals([entry('one',1),{id:'one',open:async()=>{throw new Error('partial ciphertext');}},entry('two',2)]);
 assert.equal(result.find(row=>row.id==='one').generation,1);assert.equal(result.find(row=>row.id==='two').generation,2);assert.deepEqual(result.unrecoverable,[]);
});
test('a wholly damaged draft is preserved and reported without locking healthy drafts',async()=>{
 const result=await recoverPrivateJournals([{id:'damaged',open:async()=>{throw new Error('bad authentication tag');}},entry('healthy',1)]);
 assert.equal(result.length,1);assert.equal(result[0].id,'healthy');assert.deepEqual(result.unrecoverable,['damaged']);
});
test('journal replay cannot bind another record ID or replace a higher generation',async()=>{
 const result=await recoverPrivateJournals([entry('one',4),entry('one',2),{id:'one',open:async()=>({id:'other',generation:99,data:{}})}]);
 assert.equal(result[0].generation,4);assert.equal(result[0].data.blank,'');
});
