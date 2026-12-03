import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import {Directory,File,Paths} from 'expo-file-system';
import type {VaultOwner} from './workflows';
import {validateNativeOwner} from './native-offline-model';
import {validateRoadArea,validateRoadPack,type RoadPackStore} from './offline-road-pack';
const encoder=new TextEncoder(),decoder=new TextDecoder(),keys=new Map<string,Promise<Crypto.AESEncryptionKey>>();
async function context(owner:VaultOwner,create=false){validateNativeOwner(owner);const scope=await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,owner.project.replace(/\/$/,'')+':'+owner.entityId+':'+owner.userId),directory=new Directory(Paths.document,'asset-v-road-packs-v1',scope);if(!directory.exists&&!create)return null;
 let task=keys.get(scope);if(!task){task=(async()=>{const slot='avr-road-pack-'+scope;let raw=await SecureStore.getItemAsync(slot);if(!raw){if(directory.exists&&directory.list().length)throw Error('The offline map key is unavailable. Existing encrypted areas were preserved.');const key=await Crypto.AESEncryptionKey.generate();raw=await key.encoded('hex');await SecureStore.setItemAsync(slot,raw,{keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY});}return Crypto.AESEncryptionKey.import(raw,'hex');})();keys.set(scope,task);task.catch(()=>{if(keys.get(scope)===task)keys.delete(scope);});}
 const key=await task;if(create)directory.create({intermediates:true,idempotent:true});return {scope,key,directory};
}
async function read(owner:VaultOwner,name:string,limit:number){const ctx=await context(owner);if(!ctx)return null;const file=new File(ctx.directory,name);if(!file.exists)return null;if(file.size>limit+100)throw Error('Encrypted road area exceeds its storage limit.');const sealed=Crypto.AESSealedData.fromCombined(await file.bytes()),plain=await Crypto.aesDecryptAsync(sealed,ctx.key,{additionalData:encoder.encode(ctx.scope+':'+name),output:'bytes'});if(!(plain instanceof Uint8Array)||plain.length>limit)throw Error('Encrypted road area could not be authenticated.');return JSON.parse(decoder.decode(plain));}
async function write(owner:VaultOwner,name:string,value:unknown,replace=false){const ctx=(await context(owner,true))!,target=new File(ctx.directory,name);if(target.exists&&!replace)return;const sealed=await Crypto.aesEncryptAsync(encoder.encode(JSON.stringify(value)),ctx.key,{additionalData:encoder.encode(ctx.scope+':'+name)}),bytes=await sealed.combined();if(!(bytes instanceof Uint8Array))throw Error('Road area encryption failed.');const pending=new File(ctx.directory,Crypto.randomUUID()+'.pending');pending.create();await pending.write(bytes);if(!replace&&target.exists){pending.delete();return;}await pending.move(target,{overwrite:replace});}
export const roadPackStore:RoadPackStore={
 async readArea(owner,id){if(! /^[a-f0-9]{64}$/.test(id))throw Error('Invalid road area identity.');const value=await read(owner,id+'.area',4500000);return value?validateRoadArea(value,owner):null;},
 async writeArea(area){validateRoadArea(area,area.owner);const plain=JSON.stringify(area);if(encoder.encode(plain).length>4500000)throw Error('ROAD_AREA_TOO_LARGE');const id=await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,plain);await write(area.owner,id+'.area',area);return id;},
 async readPack(owner){const value=await read(owner,'complete.pack',1000000);return value?validateRoadPack(value,owner):null;},
 async writePack(pack){validateRoadPack(pack,pack.owner);if(encoder.encode(JSON.stringify(pack)).length>1000000)throw Error('Prepared road summary exceeds the device limit. Previous coverage was retained.');await write(pack.owner,'complete.pack',pack,true);}
};
