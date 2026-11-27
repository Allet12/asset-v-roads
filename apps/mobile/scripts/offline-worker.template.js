/* Generated with the public build asset allowlist. Never cache API/session/evidence responses. */
const RELEASE='__ASSETV_RELEASE__';
const ASSETS=__ASSETV_ASSETS__;
const CACHE='assetvroads-shell-'+RELEASE;
const ALLOWED=new Set(ASSETS);
function offlineRequestAllowed(request,origin){const url=new URL(request.url);if(request.method!=='GET'||url.origin!==origin||request.headers.has('authorization')||request.headers.has('apikey')||/^\/(?:api|functions|storage|auth)(?:\/|$)/.test(url.pathname))return false;return request.mode==='navigate'||!url.search&&ALLOWED.has(url.pathname);}
self.addEventListener('install',event=>{event.waitUntil((async()=>{try{const cache=await caches.open(CACHE);for(let i=0;i<ASSETS.length;i+=4){await Promise.all(ASSETS.slice(i,i+4).map(async path=>{const response=await fetch(new Request(path,{cache:'reload',credentials:'omit',redirect:'error'}));if(!response.ok||response.type==='opaque'||new URL(response.url).origin!==self.location.origin)throw new Error('Offline build file could not be cached.');await cache.put(path,response);}));}}catch(error){await caches.delete(CACHE);throw error;}})());});
self.addEventListener('activate',event=>{event.waitUntil((async()=>{for(const name of await caches.keys())if(name.startsWith('assetvroads-shell-')&&name!==CACHE)await caches.delete(name);await self.clients.claim();})());});
self.addEventListener('fetch',event=>{if(!offlineRequestAllowed(event.request,self.location.origin))return;event.respondWith((async()=>{const cache=await caches.open(CACHE);const path=new URL(event.request.url).pathname;const cached=await cache.match(path);if(cached)return cached;if(event.request.mode==='navigate'){const shell=await cache.match('/index.html');if(shell)return shell;}return fetch(event.request);})());});
