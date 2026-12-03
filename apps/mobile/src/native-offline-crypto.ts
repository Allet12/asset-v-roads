import * as Crypto from 'expo-crypto';
import type { NativeProfileCrypto } from './native-offline-model';
const encode=(bytes:Uint8Array)=>{const parts:string[]=[];for(let start=0;start<bytes.length;start+=8192)parts.push(Array.from(bytes.subarray(start,start+8192),value=>value.toString(16).padStart(2,'0')).join(''));return parts.join('');};
const decode=(hex:string)=>{if(!/^[0-9a-f]+$/i.test(hex)||hex.length%2)throw new Error('Invalid encrypted profile encoding.');const bytes=new Uint8Array(hex.length/2);for(let i=0;i<bytes.length;i++)bytes[i]=parseInt(hex.slice(i*2,i*2+2),16);return bytes;};
async function profileKey(passphrase:string,salt:string){const [{pbkdf2Async},{sha256}]=await Promise.all([import('@noble/hashes/pbkdf2'),import('@noble/hashes/sha256')]);const bytes=await pbkdf2Async(sha256,new TextEncoder().encode(passphrase),decode(salt),{c:600000,dkLen:32,asyncTick:8});try{return await Crypto.AESEncryptionKey.import(bytes);}finally{bytes.fill(0);}}
export const nativeProfileCrypto:NativeProfileCrypto={
 hash:value=>Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,value),randomHex:()=>encode(Crypto.getRandomBytes(32)),
 async seal(passphrase,salt,plain,binding){const key=await profileKey(passphrase,salt);const result=await Crypto.aesEncryptAsync(new TextEncoder().encode(plain),key,{additionalData:new TextEncoder().encode(binding)});const bytes=await result.combined();if(!(bytes instanceof Uint8Array))throw new Error('Encrypted offline profile could not be created.');return encode(bytes);},
 async open(passphrase,salt,sealed,binding){const key=await profileKey(passphrase,salt);const result=await Crypto.aesDecryptAsync(Crypto.AESSealedData.fromCombined(decode(sealed)),key,{additionalData:new TextEncoder().encode(binding),output:'bytes'});if(!(result instanceof Uint8Array))throw new Error('Offline profile could not be decrypted.');return new TextDecoder().decode(result);}
};
