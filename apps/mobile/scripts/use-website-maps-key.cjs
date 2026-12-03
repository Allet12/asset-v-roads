// Copies only the website's deliberately public browser key. No credentials are sent.
const fs=require('node:fs');
const path=require('node:path');
async function main(){
 const response=await fetch('https://asset-v-roads.com/api/google-maps-config',{headers:{Accept:'application/json'},credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('Website map configuration returned HTTP '+response.status+'.');
 const data=await response.json();
 if(typeof data.browserKey!=='string'||! /^[a-zA-Z0-9_-]{20,180}$/.test(data.browserKey))throw Error('Website did not return a valid public browser key.');
 const file=path.resolve(__dirname,'../.env');
 let current=fs.existsSync(file)?fs.readFileSync(file,'utf8'):'';
 current=current.replace(/^EXPO_PUBLIC_GOOGLE_MAPS_WEB_API_KEY=.*\r?\n?/gm,'');
 fs.writeFileSync(file,current.trimEnd()+'\nEXPO_PUBLIC_GOOGLE_MAPS_WEB_API_KEY='+data.browserKey+'\n');
 console.log('Existing website browser key saved in apps/mobile/.env. Restart Expo with --clear. Google must allow this app address in its website restrictions.');
}
main().catch(()=>{console.error('Could not load the website public browser map configuration. No map configuration was changed. Check the connection and retry.');process.exitCode=1;});
