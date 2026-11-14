import { Directory,File,Paths,FileMode } from 'expo-file-system';
import * as Crypto from 'expo-crypto';
import * as Sharing from 'expo-sharing';
import { writeStoredArchive } from './report-archive';
export async function createReportFiles(){
 const directory=new Directory(Paths.cache,'assetv-report-'+Date.now()+'-'+Crypto.randomUUID());directory.create();const known=new Set<string>();
 function file(name:string){if(!/^[a-zA-Z0-9_.-]{1,180}$/.test(name)||name.includes('..'))throw new Error('Unsafe report filename.');return new File(directory,name);}
 async function write(name:string,value:string|Uint8Array,append=false){const target=file(name);if(!target.exists)target.create();const handle=target.open(append?FileMode.Append:FileMode.Truncate);try{await handle.writeBytes(typeof value==='string'?new TextEncoder().encode(value):value);known.add(name);}finally{handle.close();}}
 return {write,names:()=>[...known],read:async(name:string)=>file(name).bytes(),zip:async(name:string,selected?:string[])=>{const sources=selected||[...known];const target=file(name);target.create();const handle=target.open(FileMode.WriteOnly);try{await writeStoredArchive(sources,async source=>file(source).bytes(),async bytes=>handle.writeBytes(bytes));known.add(name);}finally{handle.close();}},share:async(name:string,mime:string)=>{if(!known.has(name)||!await Sharing.isAvailableAsync())throw new Error('Report sharing is unavailable.');await Sharing.shareAsync(file(name).uri,{mimeType:mime,dialogTitle:'Save or share authorised Asset V report'});},cleanup:async()=>{if(directory.exists)directory.delete();}};
}
