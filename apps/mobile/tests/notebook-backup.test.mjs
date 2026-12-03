import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes,webcrypto} from 'node:crypto';
import {backupJsonEntry,encodeBackupBytes,validateNotebookBackup} from '../src/notebook-backup-model.ts';
import {sealNotebookBackup,openNotebookBackup} from '../src/notebook-backup-crypto.ts';
import {createWebVault} from '../src/web-vault-core.ts';
const id=n=>`${String(n).padStart(8,'0')}-1111-4111-8111-111111111111`;
const owner={project:'https://example.invalid/functions/v1/asset-v-api',userId:id(1),entityId:id(2)};
const hash=async bytes=>createHash('sha256').update(bytes).digest('hex');
const photo=Uint8Array.from([0,1,2,3,255]);
function example(){const asset={id:id(3),asset_tag:'R-001',name:'Private recorded road',capture_profile:'road-linear',domain_metadata:{geometry:{type:'LineString',coordinates:[[29,-24],[29.01,-24]]}}};
 const meta={id:id(4),owner,assetId:asset.id,originalFilename:'original.jpg',contentType:'image/jpeg',sha256:createHash('sha256').update(photo).digest('hex'),sizeBytes:photo.length,kind:'photo',createdAt:'2026-12-02T10:00:00Z',generation:2,status:'Pending'};
 const draft={kind:'assessment',assetId:asset.id,assetTag:asset.asset_tag,captureProfile:'road-linear',captureType:'TMH9_VISUAL_DRAFT',state:'Draft',form:{asset,values:{notes:'Private observed notes'},evidence:[meta.id],surface:'Gravel',attributes:{},observations:{}},updatedAt:'2026-12-02T10:00:00Z'};
 return {format:'ASSETV_FIELD_NOTEBOOK_BACKUP_V1',owner,createdAt:'2026-12-02T10:00:00Z',entries:[backupJsonEntry('asset:'+asset.id,{kind:'offline-asset',asset,savedAt:'2026-12-02T10:00:00Z'}),backupJsonEntry('draft:'+id(5),draft),backupJsonEntry('evidence-meta:'+meta.id,meta),{id:'evidence-file:'+meta.id,hex:encodeBackupBytes(photo)}]};}
const encoder=new TextEncoder(),decoder=new TextDecoder();
async function key(pass,salt){const material=await webcrypto.subtle.importKey('raw',encoder.encode(pass),'PBKDF2',false,['deriveKey']);return webcrypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:Buffer.from(salt,'hex'),iterations:600000},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
const crypto={hash:async value=>createHash('sha256').update(value).digest('hex'),randomHex:()=>randomBytes(32).toString('hex'),seal:async(pass,salt,plain,binding)=>{const iv=randomBytes(12),cipher=await webcrypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(binding)},await key(pass,salt),encoder.encode(plain));return Buffer.concat([iv,Buffer.from(cipher)]).toString('hex');},open:async(pass,salt,sealed,binding)=>{const data=Buffer.from(sealed,'hex');return decoder.decode(await webcrypto.subtle.decrypt({name:'AES-GCM',iv:data.subarray(0,12),additionalData:encoder.encode(binding)},await key(pass,salt),data.subarray(12)));}};
test('backup validates retained road, draft, original bytes and recorded SHA-256 without mutating the source',async()=>{const source=example(),before=structuredClone(source);await validateNotebookBackup(source,owner,hash);assert.deepEqual(source,before);});
test('missing originals, altered originals and missing local manifests block restoration',async()=>{
 let source=example();source.entries=source.entries.filter(row=>!row.id.startsWith('evidence-file:'));await assert.rejects(validateNotebookBackup(source,owner,hash),/missing one or more original/);
 source=example();source.entries.at(-1).hex='01010203ff';await assert.rejects(validateNotebookBackup(source,owner,hash),/integrity/);
 source=example();source.entries=source.entries.filter(row=>!row.id.startsWith('evidence-meta:'));await assert.rejects(validateNotebookBackup(source,owner,hash),/manifest/);
});
test('foreign identities, duplicate/path-like IDs and foreign upload destinations are rejected before writes',async()=>{
 await assert.rejects(validateNotebookBackup(example(),{...owner,entityId:id(9)},hash),/account and municipality/);
 let source=example();source.entries.push(source.entries[0]);await assert.rejects(validateNotebookBackup(source,owner,hash),/duplicate/);
 source=example();source.entries[0].id='asset:../../outside';await assert.rejects(validateNotebookBackup(source,owner,hash),/invalid/);
 source=example();const meta=JSON.parse(Buffer.from(source.entries[2].hex,'hex').toString());meta.ticket={evidenceId:id(8),uploadUrl:'https://foreign.invalid/storage/v1/object/upload/sign/file'};source.entries[2]=backupJsonEntry(source.entries[2].id,meta);await assert.rejects(validateNotebookBackup(source,owner,hash),/another service/);
});
test('encrypted backup binds account and municipality, detects tampering, and contains no clear originals or field data',async()=>{
 const source=example(),password='A private backup passphrase!',sealed=await sealNotebookBackup(crypto,source,password);assert.equal(sealed.includes('Private observed notes'),false);assert.equal(sealed.includes('original.jpg'),false);assert.equal(sealed.includes(owner.userId),false);assert.equal(sealed.includes(password),false);
 assert.deepEqual(await openNotebookBackup(crypto,sealed,owner,password,hash),source);
 await assert.rejects(openNotebookBackup(crypto,sealed,{...owner,userId:id(9)},password,hash),/another account/);
 await assert.rejects(openNotebookBackup(crypto,sealed,owner,'Incorrect passphrase',hash),/integrity/);
 const changed=JSON.parse(sealed);changed.sealed=changed.sealed.slice(0,-2)+(changed.sealed.endsWith('00')?'01':'00');await assert.rejects(openNotebookBackup(crypto,JSON.stringify(changed),owner,password,hash),/integrity/);
});
test('restored browser rows are staged under the current notebook key and keep the current access header unchanged',async()=>{
 const headers=new Map(),rows=new Map();const db={header:async id=>headers.get(id),headers:async()=>[...headers.values()],addHeader:async header=>headers.set(header.id,header),rows:async scope=>[...rows.values()].filter(row=>row.scope===scope),row:async id=>rows.get(id),compareWrite:async(row,expected)=>{if((rows.get(row.key)?.generation||0)!==expected)throw Error('changed');rows.set(row.key,row);},compareDelete:async()=>{throw Error('must not delete');}};
 const vault=await createWebVault(db,owner,'field@example.invalid','Assessor','Current account passphrase!','Field Verifier'),before=structuredClone([...headers]),staged=await vault.prepareRestoredRows(example().entries);assert.equal(rows.size,0);assert.deepEqual([...headers],before);
 for(const row of staged)rows.set(row.key,row);assert.deepEqual(new Uint8Array((await vault.readBytes('evidence-file:'+id(4))).value),photo);assert.equal((await vault.readJSON('draft:'+id(5))).data.form.values.notes,'Private observed notes');assert.deepEqual([...headers],before);
 vault.lock();await assert.rejects(vault.prepareRestoredRows(example().entries),/Unlock/);
});
