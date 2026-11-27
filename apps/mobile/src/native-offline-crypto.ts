import * as Crypto from 'expo-crypto';
import type { NativeProfileCrypto } from './native-offline-model';
const encode=(bytes:Uint8Array)=>Array.from(bytes,value=>value.toString(16).padStart(2,'0')).join('');
const decode=(hex:string)=>{if(!/^[0-9a-f]+$/i.test(hex)||hex.length%2)throw new Error('Invalid encrypted profile encoding.');return Uint8Array.from(hex.match(/../g)!,value=>parseInt(value,16));};
async function profileKey(passphrase:string,salt:string){const [{pbkdf2Async},{sha256}]=await Promise.all([import('@noble/hashes/pbkdf2'),import('@noble/hashes/sha256')]);const bytes=await pbkdf2Async(sha256,new TextEncoder().encode(passphrase),decode(salt),{c:600000,dkLen:32,asyncTick:8});try{return await Crypto.AESEncryptionKey.import(bytes);}finally{bytes.fill(0);}}
export const nativeProfileCrypto:NativeProfileCrypto={
 hash:value=>Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,value),randomHex:()=>encode(Crypto.getRandomBytes(32)),
 async seal(passphrase,salt,plain,binding){const key=await profileKey(passphrase,salt);const result=await Crypto.aesEncryptAsync(new TextEncoder().encode(plain),key,{additionalData:new TextEncoder().encode(binding)});const bytes=await result.combined();if(!(bytes instanceof Uint8Array))throw new Error('Encrypted offline profile could not be created.');return encode(bytes);},
 async open(passphrase,salt,sealed,binding){const key=await profileKey(passphrase,salt);const result=await Crypto.aesDecryptAsync(Crypto.AESSealedData.fromCombined(decode(sealed)),key,{additionalData:new TextEncoder().encode(binding),output:'bytes'});if(!(result instanceof Uint8Array))throw new Error('Offline profile could not be decrypted.');return new TextDecoder().decode(result);}
};
