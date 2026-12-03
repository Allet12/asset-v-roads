/* Generated with the public build asset allowlist. Never cache API/session/evidence responses. */
const RELEASE='__ASSETV_RELEASE__';
const ASSETS=__ASSETV_ASSETS__;
const CACHE='assetvroads-shell-'+RELEASE;
const ALLOWED=new Set(ASSETS);
function offlineRequestAllowed(request,origin){const url=new URL(request.url);if(request.method!=='GET'||url.origin!==origin||request.headers.has('authorization')||request.headers.has('apikey')||/^\/(?:api|functions|storage|auth)(?:\/|$)/.test(url.pathname))return false;return request.mode==='navigate'||!url.search&&ALLOWED.has(url.pathname);}
self.addEventListener('install',event=>{event.waitUntil((async()=>{try{const cache=await caches.open(CACHE);for(let i=0;i<ASSETS.length;i+=4){await Promise.all(ASSETS.slice(i,i+4).map(async path=>{const response=await fetch(new Request(path,{cache:'reload',credentials:'omit',redirect:'error'}));if(!response.ok||response.type==='opaque'||new URL(response.url).origin!==self.location.origin)throw new Error('Offline build file could not be cached.');await cache.put(path,response);}));}}catch(error){await caches.delete(CACHE);throw error;}})());});
self.addEventListener('activate',event=>{event.waitUntil((async()=>{for(const name of await caches.keys())if(name.startsWith('assetvroads-shell-')&&name!==CACHE)await caches.delete(name);await self.clients.claim();})());});
self.addEventListener('fetch',event=>{if(!offlineRequestAllowed(event.request,self.location.origin))return;event.respondWith((async()=>{const cache=await caches.open(CACHE);const path=new URL(event.request.url).pathname;const cached=await cache.match(path);if(cached)return cached;if(event.request.mode==='navigate'){const shell=await cache.match('/index.html');if(shell)return shell;}return fetch(event.request);})());});
// Repair individual missing public files without clearing encrypted notebooks,
// replacing saved work or caching authenticated responses.
let repairing=null;
async function shellStatus(){
 const cache=await caches.open(CACHE);let cached=0;
 for(const path of ASSETS){const response=await cache.match(path);if(response?.ok)cached++;}
 return {complete:cached===ASSETS.length,cached,total:ASSETS.length};
}
async function repairShell(){
 const cache=await caches.open(CACHE);
 for(const path of ASSETS){
  if((await cache.match(path))?.ok)continue;
  for(let attempt=0;attempt<2;attempt++){
   try{
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
    let response;
    try{response=await fetch(new Request(path,{cache:'reload',credentials:'omit',redirect:'error',signal:controller.signal}));}
    finally{clearTimeout(timer);}
    if(!response.ok||response.type==='opaque'||new URL(response.url).origin!==self.location.origin){
     if([401,403,404].includes(response.status))break;
     throw Error('Public file unavailable');
    }
    await cache.put(path,response);break;
   }catch{/* Keep healthy files; the next verification reports incomplete files. */}
  }
 }
 return shellStatus();
}
self.addEventListener('message',event=>{
 const port=event.ports?.[0],type=event.data?.type;
 if(!port||!['ASSETV_SHELL_STATUS','ASSETV_SHELL_REPAIR'].includes(type))return;
 try{if(!event.source?.url||new URL(event.source.url).origin!==self.location.origin)return;}catch{return;}
 event.waitUntil((async()=>{
  try{
   if(type==='ASSETV_SHELL_REPAIR'&&!repairing)repairing=repairShell().finally(()=>{repairing=null;});
   const status=await (type==='ASSETV_SHELL_REPAIR'?repairing:shellStatus());
   port.postMessage({type:'done',...status});
  }catch{port.postMessage({type:'error',code:'SHELL_STORAGE_UNAVAILABLE'});}
 })());
});
