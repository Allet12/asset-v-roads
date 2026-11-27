import type { VaultOwner } from './workflows';
export type Sealed={iv:Uint8Array;bytes:ArrayBuffer};
export type VaultHeader={id:string;scope:string;salt:Uint8Array;iterations:number;proof:Sealed;version:1};
export type VaultRow={key:string;scope:string;id:string;generation:number;sealed:Sealed};
export interface VaultDatabase{
 header:(id:string)=>Promise<VaultHeader|undefined>;
 headers:()=>Promise<VaultHeader[]>;
 addHeader:(value:VaultHeader)=>Promise<void>;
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
async function derive(passphrase:string,salt:Uint8Array,iterations:number){const material=await crypto.subtle.importKey('raw',text.encode(passphrase),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:bytes(salt),iterations},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
async function seal(key:CryptoKey,value:ArrayBuffer,binding:string):Promise<Sealed>{const iv=crypto.getRandomValues(new Uint8Array(12));return {iv,bytes:await crypto.subtle.encrypt({name:'AES-GCM',iv:bytes(iv),additionalData:text.encode(binding)},key,value)};}
async function open(key:CryptoKey,value:Sealed,binding:string){if(!(value?.iv instanceof Uint8Array)||value.iv.length!==12||!(value.bytes instanceof ArrayBuffer))throw new Error('Encrypted notebook entry is damaged.');return crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(value.iv),additionalData:text.encode(binding)},key,value.bytes);}
export class OpenWebVault{
 readonly identity:LocalIdentity;readonly scope:string;private key:CryptoKey|null;private db:VaultDatabase;
 constructor(db:VaultDatabase,key:CryptoKey,scope:string,identity:LocalIdentity){this.db=db;this.key=key;this.scope=scope;this.identity=identity;}
 lock(){this.key=null;}
 private encryptionKey(){if(!this.key)throw new Error('Unlock the browser notebook first.');return this.key;}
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
 const salt=crypto.getRandomValues(new Uint8Array(16)),iterations=600000,key=await derive(passphrase,salt,iterations);const identity={owner:{...owner},email:email.trim().toLowerCase(),displayName,role,createdAt:new Date().toISOString()};const proof=await seal(key,bytes(text.encode(JSON.stringify(identity))),'assetv-web-vault-proof-v1:'+id+':'+scope);
 await db.addHeader({id,scope,salt,iterations,proof,version:1});return new OpenWebVault(db,key,scope,identity);
}
export async function unlockWebVault(db:VaultDatabase,project:string,email:string,passphrase:string){
 const id=await aliasOf(project,email),header=await db.header(id);if(!header)throw new Error('No saved notebook for this account on this website address. Enable it online first.');
 if(header.version!==1||header.iterations!==600000||!(header.salt instanceof Uint8Array)||header.salt.length!==16)throw new Error('Notebook encryption settings are damaged. Existing data was preserved.');
 const key=await derive(passphrase,header.salt,header.iterations);let identity:LocalIdentity;try{identity=JSON.parse(decoder.decode(await open(key,header.proof,'assetv-web-vault-proof-v1:'+id+':'+header.scope)));}catch{throw new Error('Incorrect offline passphrase or damaged notebook. Nothing was removed.');}
 if(!validOwner(identity.owner)||identity.owner.project.replace(/\/$/,'')!==project.replace(/\/$/,'')||identity.email!==email.trim().toLowerCase()||await scopeOf(identity.owner)!==header.scope)throw new Error('Notebook identity did not match. Nothing was removed.');return new OpenWebVault(db,key,header.scope,identity);
}
