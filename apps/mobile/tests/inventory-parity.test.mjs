import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApi} from '../src/api.ts';
import {inventoryEditAllowed,inventoryFilters,selectedInventoryCsv,inventoryCell} from '../src/inventory-model.ts';
import {prepareInventoryExport} from '../src/inventory-export.ts';
import {exportAsset} from '../src/complete-register.ts';
import {buildInventoryRegisterFiles} from '../src/vendor/network-register-export.mjs';
const id='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const config={baseUrl:'https://example.invalid/functions/v1/asset-v-api',publicKey:'public'};
const json=data=>new Response(JSON.stringify(data));
const raw=(i=1)=>({id:'11111111-1111-4111-8111-'+String(i).padStart(12,'0'),asset_tag:'ROAD-'+i,name:i===1?'=SUM(1,2)':'Road '+i,capture_profile:i%3===0?'civil-structure':'road-linear',condition:'Unknown',status:'Active',verification_status:'Unverified',verification_confidence:0,revision:1,domain_metadata:{roadSurface:'Gravel',roadSurfaceSubtype:'Earth Road',startKm:0,endKm:2,lengthKm:1.5,widthM:4,municipality:'Fixture municipality'}});
test('inventory modes are server filters and supported 100-record pages remain tenant scoped',async()=>{
 assert.deepEqual(inventoryFilters('unverified'),{profile:'',verification:'pending'});assert.equal(inventoryFilters('structures').profile,'civil-structure');
 const api=createApi(config,async(url,options)=>{const q=new URL(url).searchParams;assert.equal(q.get('limit'),'100');assert.equal(q.get('offset'),'100');assert.equal(q.get('verification'),'pending');assert.equal(q.get('subtype'),'Earth Road');assert.equal(q.has('entityId'),false);assert.equal(options.headers.Authorization,'Bearer session');return json({items:[raw()],total:102,offset:100,limit:100});});
 const page=await api.roads('session','Road',100,undefined,{profile:'road-linear',verification:'pending',surface:'Gravel',subtype:'Earth Road'},100);assert.equal(page.items[0].verification_confidence,0);
 await assert.rejects(api.roads('session','',0,undefined,{verification:'any'}));await assert.rejects(api.roads('session','',0,undefined,{subtype:'Invented surface'}));
});
test('only one selected editable record with the existing write permission can be edited',()=>{
 const user={role:'System Administrator',permissions:['*']},row=raw();assert.equal(inventoryEditAllowed(user,[row],false),true);assert.equal(inventoryEditAllowed(user,[row],true),false);assert.equal(inventoryEditAllowed(user,[row,raw(2)],false),false);assert.equal(inventoryEditAllowed({...user,permissions:['assets.read']},[row],false),false);assert.equal(inventoryEditAllowed(user,[{...row,domain_metadata:{registerSource:'RRAMS'}}],false),false);
 assert.equal(inventoryCell({...row,risk_score:null,risk_band:null},'Control risk'),'— Not scored');assert.equal(inventoryCell({...row,carrying_value:0},'Recorded book value').includes('0'),true);assert.match(selectedInventoryCsv([row]),/'=SUM/);
});
test('complete inventory streams verified pages to the exact website CSV columns, preserving structures and measured length',async()=>{
 const rows=Array.from({length:203},(_,i)=>raw(i+1)),stored=new Map(),archives=[];let reads=0;
 const writer={write:async(name,data,append=false)=>{stored.set(name,(append?stored.get(name)||'':'')+(typeof data==='string'?data:new TextDecoder().decode(data)));},zip:async(name,entries)=>archives.push({name,entries})};
 const result=await prepareInventoryExport(async offset=>{reads++;return {items:rows.slice(offset,offset+200),offset,limit:200,total:rows.length};},writer,()=>{},undefined,'2026-12-02T12:00:00Z');
 const expected=buildInventoryRegisterFiles(rows.map(row=>({...exportAsset(row),revision:row.revision,parentAssetId:row.parent_asset_id})),{exportedAt:'2026-12-02T12:00:00Z'});
 for(const entry of expected.entries)assert.equal(stored.get(entry.name),new TextDecoder('utf-8',{ignoreBOM:true}).decode(entry.bytes));assert.equal(reads,2);assert.equal(result.manifest.totalRecords,203);assert.equal(result.manifest.structures,67);assert.equal(archives.length,1);assert.match(stored.get('road-register-001.csv'),/1\.5/);assert.equal(result.archives.length,1);
});
test('a changed count or cancelled full export offers no incomplete archive',async()=>{
 const archives=[];let calls=0;const writer={write:async()=>{},zip:async name=>archives.push(name)};
 await assert.rejects(prepareInventoryExport(async offset=>{calls++;return {items:Array.from({length:200},(_,i)=>raw(i+1)),total:calls===1?201:202,offset,limit:200};},writer,()=>{}),/changed|incomplete/);assert.equal(archives.length,0);
 const controller=new AbortController();controller.abort();await assert.rejects(prepareInventoryExport(async()=>assert.fail('No download after cancellation'),writer,()=>{},controller.signal),/cancelled/);
});
test('recycle bin uses the website bounded read and explicit restore contract',async()=>{
 const calls=[];const api=createApi(config,async(url,options)=>{calls.push([url,options]);if(url.includes('/disposals?'))return json({items:[{id,status:'Disposed'}],total:1,canRestore:true});assert.equal(JSON.parse(options.body).reason,'Documented restoration');return json({id,status:'Active'});});
 const page=await api.roadDisposals('session',0);assert.equal(page.canRestore,true);await api.restoreDisposedRoad('session',id,'Documented restoration');assert.match(calls[0][0],/\/api\/assets\/disposals\?limit=50&offset=0$/);assert.match(calls[1][0],new RegExp('/api/assets/'+id+'/restore$'));await assert.rejects(api.restoreDisposedRoad('session',other,'short'));
});
