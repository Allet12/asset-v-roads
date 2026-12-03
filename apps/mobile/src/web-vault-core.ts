import type { VaultOwner } from './workflows';
export type Sealed={iv:Uint8Array;bytes:ArrayBuffer};
import {decodeBackupBytes,type BackupEntry} from './notebook-backup-model.ts';
export type VaultHeader={id:string;scope:string;salt:Uint8Array;iterations:number;proof:Sealed;version:1;automatic?:{salt:Uint8Array;iterations:600000;sealed:Sealed;generation:number;blocked?:boolean}};
export type VaultRow={key:string;scope:string;id:string;generation:number;sealed:Sealed};
export interface VaultDatabase{
 header:(id:string)=>Promise<VaultHeader|undefined>;
 headers:()=>Promise<VaultHeader[]>;
 addHeader:(value:VaultHeader)=>Promise<void>;
 replaceHeader?:(value:VaultHeader,expectedAutomaticGeneration:number)=>Promise<void>;
 rows:(scope:string)=>Promise<VaultRow[]>;
 row:(key:string)=>Promise<VaultRow|undefined>;
 compareWrite:(value:VaultRow,expected:number)=>Promise<void>;
 compareDelete:(key:string,expected:number)=>Promise<void>;
}
export type LocalIdentity={owner:VaultOwner;email:string;displayName:string;role:string;createdAt:string};
const text=new TextEncoder(),decoder=new TextDecoder();
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const bytes=(value:Uint8Array)=>Uint8Array.from(value).buffer;
const validOwner=(owner:VaultOwner)=>!!owner&&uuid.test(owner.userId)&&uuid.test(owner.entityId)&&/^https:\/\//.test(owner.project);
const keyOf=(scope:string,id:string)=>scope+':'+id;
export async function digestText(value:string){const hash=await crypto.subtle.digest('SHA-256',text.encode(value));return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');}
export async function scopeOf(owner:VaultOwner){if(!validOwner(owner))throw new Error('A verified workspace is required.');return digestText(owner.project.replace(/\/$/,'')+':'+owner.entityId+':'+owner.userId);}
export const aliasOf=(project:string,email:string)=>digestText(project.replace(/\/$/,'')+':'+email.trim().toLowerCase());
async function deriveMaterial(passphrase:string,salt:Uint8Array,iterations:number){const material=await crypto.subtle.importKey('raw',text.encode(passphrase),'PBKDF2',false,['deriveBits']);return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes(salt),iterations},material,256));}
const importMaterial=(raw:Uint8Array)=>crypto.subtle.importKey('raw',bytes(raw),{name:'AES-GCM'},false,['encrypt','decrypt']);
async function derive(passphrase:string,salt:Uint8Array,iterations:number){const raw=await deriveMaterial(passphrase,salt,iterations);try{return await importMaterial(raw);}finally{raw.fill(0);}}
async function seal(key:CryptoKey,value:ArrayBuffer,binding:string):Promise<Sealed>{const iv=crypto.getRandomValues(new Uint8Array(12));return {iv,bytes:await crypto.subtle.encrypt({name:'AES-GCM',iv:bytes(iv),additionalData:text.encode(binding)},key,value)};}
async function open(key:CryptoKey,value:Sealed,binding:string){if(!(value?.iv instanceof Uint8Array)||value.iv.length!==12||!(value.bytes instanceof ArrayBuffer))throw new Error('Encrypted notebook entry is damaged.');return crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(value.iv),additionalData:text.encode(binding)},key,value.bytes);}
export class OpenWebVault{
 readonly identity:LocalIdentity;readonly scope:string;private key:CryptoKey|null;private db:VaultDatabase;private material?:Uint8Array;
 constructor(db:VaultDatabase,key:CryptoKey,scope:string,identity:LocalIdentity,material?:Uint8Array){this.db=db;this.key=key;this.scope=scope;this.identity=identity;this.material=material;}
 lock(){this.key=null;this.material?.fill(0);this.material=undefined;}
 async enableAutomatic(password:string,verified?:LocalIdentity){
  this.encryptionKey();if(!this.material||!this.db.replaceHeader||!password||password.length>200)throw new Error('Automatic offline access could not be prepared.');
  const identity=verified||this.identity; if(await scopeOf(identity.owner)!==this.scope||identity.email!==this.identity.email)throw new Error('Offline account changed. Existing work was preserved.');
  const id=await aliasOf(identity.owner.project,identity.email),header=await this.db.header(id);if(!header||header.scope!==this.scope)throw new Error('Notebook identity changed.');
  const salt=crypto.getRandomValues(new Uint8Array(16)),key=await derive(password,salt,600000);
  const sealed=await seal(key,bytes(text.encode(JSON.stringify({identity,key:Array.from(this.material)}))),'assetv-auto-unlock-v1:'+id+':'+this.scope);
  this.encryptionKey();await this.db.replaceHeader({...header,automatic:{salt,iterations:600000,sealed,generation:(header.automatic?.generation||0)+1}},header.automatic?.generation||0);
 }
 private encryptionKey(){if(!this.key)throw new Error('Unlock the browser notebook first.');return this.key;}
 // This copy may only be persisted inside device-bound encrypted session state.
 deviceSessionMaterial(){this.encryptionKey();if(!this.material)throw Error('Notebook key is unavailable for session recovery.');return Array.from(this.material);}
 async prepareRestoredRows(entries:BackupEntry[]){const key=this.encryptionKey(),rows:VaultRow[]=[];for(const entry of entries){const sealed=await seal(key,bytes(decodeBackupBytes(entry.hex)),this.binding(entry.id,1));this.encryptionKey();rows.push({key:keyOf(this.scope,entry.id),scope:this.scope,id:entry.id,generation:1,sealed});}return rows;}
 private binding(id:string,generation:number){return 'assetv-web-vault-v1:'+this.scope+':'+id+':'+generation;}
 async readBytes(id:string){const key=this.encryptionKey(),row=await this.db.row(keyOf(this.scope,id));if(!row)throw new Error('Local record is unavailable.');if(row.scope!==this.scope||row.id!==id||!Number.isSafeInteger(row.generation)||row.generation<1)throw new Error('Local record identity is invalid.');const value=await open(key,row.sealed,this.binding(id,row.generation));this.encryptionKey();return {id,generation:row.generation,value};}
 async readJSON(id:string){const result=await this.readBytes(id);return {id,generation:result.generation,data:JSON.parse(decoder.decode(result.value)) as Record<string,unknown>};}
 async listJSON(prefix:string){this.encryptionKey();const rows=await this.db.rows(this.scope);const items:{id:string;generation:number;data:Record<string,unknown>}[]=[],unrecoverable:string[]=[];for(const row of rows.filter(row=>row.id.startsWith(prefix))){try{items.push(await this.readJSON(row.id));}catch{this.encryptionKey();unrecoverable.push(row.id);}}return {items,unrecoverable};}
 async writeBytes(id:string,value:ArrayBuffer,expected:number){const key=this.encryptionKey();if(!/^[A-Za-z0-9:_-]{1,150}$/.test(id)||!Number.isSafeInteger(expected)||expected<0||value.byteLength>50*1024*1024)throw new Error('Invalid or oversized local record.');const generation=expected+1;const sealed=await seal(key,value,this.binding(id,generation));this.encryptionKey();await this.db.compareWrite({key:keyOf(this.scope,id),scope:this.scope,id,generation,sealed},expected);return generation;}
 async writeJSON(id:string,data:Record<string,unknown>,expected:number){const encoded=text.encode(JSON.stringify(data));if(encoded.byteLength>512*1024)throw new Error('This draft exceeds the browser notebook limit.');const generation=await this.writeBytes(id,bytes(encoded),expected);return {id,generation,data:structuredClone(data)};}
 async remove(id:string,generation:number){this.encryptionKey();await this.db.compareDelete(keyOf(this.scope,id),generation);}
}
export async function createWebVault(db:VaultDatabase,owner:VaultOwner,email:string,displayName:string,passphrase:string,role='Viewer'){
 if(passphrase.length<12||passphrase.length>200)throw new Error('Choose a separate offline passphrase of 12–200 characters.');if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))throw new Error('A verified account email is required.');
 const id=await aliasOf(owner.project,email),scope=await scopeOf(owner);if(await db.header(id))throw new Error('This browser already has a notebook for this account. Unlock it instead; existing data was preserved.');
 const salt=crypto.getRandomValues(new Uint8Array(16)),iterations=600000,raw=await deriveMaterial(passphrase,salt,iterations),key=await importMaterial(raw);const identity={owner:{...owner},email:email.trim().toLowerCase(),displayName,role,createdAt:new Date().toISOString()};const proof=await seal(key,bytes(text.encode(JSON.stringify(identity))),'assetv-web-vault-proof-v1:'+id+':'+scope);
 await db.addHeader({id,scope,salt,iterations,proof,version:1});return new OpenWebVault(db,key,scope,identity,raw);
}
export async function unlockWebVault(db:VaultDatabase,project:string,email:string,passphrase:string){
 const id=await aliasOf(project,email),header=await db.header(id);if(!header)throw new Error('No saved notebook for this account on this website address. Enable it online first.');
 if(header.version!==1||header.iterations!==600000||!(header.salt instanceof Uint8Array)||header.salt.length!==16)throw new Error('Notebook encryption settings are damaged. Existing data was preserved.');
 const raw=await deriveMaterial(passphrase,header.salt,header.iterations),key=await importMaterial(raw);let identity:LocalIdentity;try{identity=JSON.parse(decoder.decode(await open(key,header.proof,'assetv-web-vault-proof-v1:'+id+':'+header.scope)));}catch{raw.fill(0);throw new Error('Incorrect offline passphrase or damaged notebook. Nothing was removed.');}
 if(!validOwner(identity.owner)||identity.owner.project.replace(/\/$/,'')!==project.replace(/\/$/,'')||identity.email!==email.trim().toLowerCase()||await scopeOf(identity.owner)!==header.scope){raw.fill(0);throw new Error('Notebook identity did not match. Nothing was removed.');}return new OpenWebVault(db,key,header.scope,identity,raw);
}

export async function unlockAutomaticWebVault(db:VaultDatabase,project:string,email:string,password:string,allowOnlineRecovery=false){
 const id=await aliasOf(project,email),header=await db.header(id),slot=header?.automatic;
 if(!header||!slot)throw new Error('Automatic offline access is not ready here. Sign in online once, or use your existing offline passphrase.');
 if(slot.blocked&&!allowOnlineRecovery)throw new Error('Sign in online again to revalidate this account before offline access. Encrypted work was preserved.');
 if(!password||password.length>200||slot.iterations!==600000||!(slot.salt instanceof Uint8Array)||slot.salt.length!==16)throw new Error('Invalid offline unlock settings. Existing work was preserved.');
 let parsed:{identity:LocalIdentity;key:number[]};
 try{const key=await derive(password,slot.salt,slot.iterations);parsed=JSON.parse(decoder.decode(await open(key,slot.sealed,'assetv-auto-unlock-v1:'+id+':'+header.scope)));}catch{throw new Error('Offline password did not unlock saved work. Use the password from your last successful online sign-in.');}
 const identity=parsed.identity;
 if(!identity||!validOwner(identity.owner)||identity.owner.project.replace(/\/$/,'')!==project.replace(/\/$/,'')||identity.email!==email.trim().toLowerCase()||await scopeOf(identity.owner)!==header.scope||!Array.isArray(parsed.key)||parsed.key.length!==32||parsed.key.some(v=>!Number.isInteger(v)||v<0||v>255))throw new Error('Offline account identity is invalid.');
 const raw=Uint8Array.from(parsed.key);parsed.key.fill(0);return new OpenWebVault(db,await importMaterial(raw),header.scope,identity,raw);
}
export async function createAutomaticWebVault(db:VaultDatabase,owner:VaultOwner,email:string,name:string,password:string,role:string){
 // Commit the initial header and password wrapper together. A failed write must
 // not leave a notebook whose randomly generated setup secret cannot be recovered.
 let staged:VaultHeader|undefined;
 const staging:VaultDatabase={...db,
  header:async id=>staged?.id===id?staged:db.header(id),
  addHeader:async value=>{if(await db.header(value.id))throw new Error('A notebook already exists. Existing work was preserved.');staged=value;},
  replaceHeader:async(value,expected)=>{if(staged){if(expected!==0||staged.id!==value.id)throw new Error('Offline setup changed.');await db.addHeader(value);staged=undefined;}else{if(!db.replaceHeader)throw new Error('Offline access cannot be refreshed.');await db.replaceHeader(value,expected);}}
 };
 const secret=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
 const vault=await createWebVault(staging,owner,email,name,secret,role);
 try{await vault.enableAutomatic(password);return vault;}catch(error){vault.lock();throw error;}
}
export async function resumeDeviceWebVault(db:VaultDatabase,identity:LocalIdentity,material:number[],expectedGeneration:number){
 if(!Array.isArray(material)||material.length!==32||material.some(value=>!Number.isInteger(value)||value<0||value>255))throw Error('Invalid device session key.');
 const scope=await scopeOf(identity.owner),id=await aliasOf(identity.owner.project,identity.email),header=await db.header(id);
 if(!header||header.scope!==scope||!header.automatic||header.automatic.blocked||header.automatic.generation!==expectedGeneration)throw Error('Offline access changed. Sign in with your password to prepare it again.');
 const raw=Uint8Array.from(material),key=await importMaterial(raw);let proof:LocalIdentity;
 try{proof=JSON.parse(decoder.decode(await open(key,header.proof,'assetv-web-vault-proof-v1:'+id+':'+scope)));if(await scopeOf(proof.owner)!==scope||proof.email!==identity.email)throw Error('Device session ownership changed.');}
 catch(error){raw.fill(0);throw error;}
 return new OpenWebVault(db,key,scope,identity,raw);
}
