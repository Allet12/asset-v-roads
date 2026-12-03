const fs=require('fs'),http=require('http'),path=require('path'),{spawn}=require('child_process');
const root=path.resolve(__dirname,process.env.UI_ROOT||'../dist'),out=path.resolve(__dirname,'../.validation/website-ui');fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'application/javascript','.png':'image/png','.json':'application/json','.css':'text/css','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{let p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep)&&p!==root){res.writeHead(403);res.end();return;}if(!fs.existsSync(p)||fs.statSync(p).isDirectory())p=path.join(root,'index.html');res.setHeader('Content-Type',mime[path.extname(p)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');fs.createReadStream(p).pipe(res);});
let preferencesFixture={widgets:[]},metadataFixture=null,metadataPatchCount=0,apiOffline=false,offlineApiAttempts=0;
const lengthFixture={schemaVersion:1,unit:'km',totalKm:250.75,roadCount:3,withoutLength:0,surfaces:[{surface:'Paved',km:100.25,roadCount:2,withoutLength:0,subcategories:[{name:'Block Paved',km:25.25,roadCount:1,withoutLength:0},{name:'Flex Pave',km:75,roadCount:1,withoutLength:0},{name:'Concrete',km:0,roadCount:0,withoutLength:0}]},{surface:'Gravel',km:150.5,roadCount:1,withoutLength:0,subcategories:[{name:'Earth',km:150.5,roadCount:1,withoutLength:0},...['Ashfield','Reflect','Lock'].map(name=>({name,km:0,roadCount:0,withoutLength:0}))]},{surface:'Other',km:0,roadCount:0,withoutLength:0,subcategories:[{name:'Not specified',km:0,roadCount:0,withoutLength:0}]}]};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const debugPort=9500+Math.floor(Math.random()*1000);let chrome,ws;let fixtureBackupPath;const pending=new Map();let seq=0;const errors=[];
function send(method,params={}){return new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));setTimeout(()=>{if(pending.has(id)){pending.delete(id);reject(Error('CDP timeout: '+method));}},45000).unref();});}
async function interceptSend(method,params){try{return await send(method,params);}catch(error){if(!error.message.includes('Invalid InterceptionId'))errors.push(error.message);}}
async function evaluate(expression){const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text+JSON.stringify(r.exceptionDetails.exception));return r.result.value;}
async function waitFor(expression){for(let i=0;i<40;i++){if(await evaluate(expression))return;await delay(250);}throw Error('Timed out: '+expression+'; state: '+await evaluate("JSON.stringify({url:location.pathname+location.search,text:document.body?.innerText?.slice(0,4500),tabs:Array.from(document.querySelectorAll('[role=tab]')).map(e=>({text:e.innerText,selected:e.getAttribute('aria-selected')}))})"));}
async function shot(name,width,height){await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});await delay(500);const r=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(r.data,'base64'));}
async function main(){
 await new Promise(r=>server.listen(8765,'127.0.0.1',r));
 chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-sandbox','--disable-dev-shm-usage','--no-first-run','--no-default-browser-check','--remote-debugging-port='+debugPort,'--user-data-dir='+path.join(out,'chrome-profile-'+Date.now()),'about:blank'],{windowsHide:true,stdio:'ignore'});
 let tabs;for(let i=0;i<40;i++){try{tabs=await(await fetch('http://127.0.0.1:'+debugPort+'/json',{signal:AbortSignal.timeout(2000)})).json();break;}catch{await delay(250);}}
 if(!tabs)throw Error('Headless Chrome could not start');
 ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 ws.onmessage=async e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}return;}
  if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
  if(m.method==='Fetch.requestPaused'){
   const {requestId,request}=m.params;const url=new URL(request.url);
   if(url.hostname==='127.0.0.1'){await interceptSend('Fetch.continueRequest',{requestId});return;}
   if(url.hostname==='maps.googleapis.com'){await interceptSend('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/javascript'}],body:Buffer.from('window.gm_authFailure?.();').toString('base64')});return;}
   if(apiOffline){offlineApiAttempts++;await interceptSend('Fetch.failRequest',{requestId,errorReason:'InternetDisconnected'});return;}
   // Only fixture data; no requests, credentials or writes reach production.
   let data={};const p=url.pathname;
   const road={id:'33333333-3333-4333-8333-333333333333',asset_tag:'UI-ROAD-001',name:'UI fixture road',capture_profile:'road-linear',condition:'Good',status:'Active',verification_status:'Unverified',revision:1,domain_metadata:{roadSurface:'Gravel',roadSurfaceSubtype:'Earth Road',startKm:0,endKm:1.5,widthM:5,geometry:{type:'LineString',coordinates:[[29,-23],[29.01,-23.005]]},cdmTrafficSourceObservations:[{countDate:'2026-11-30',observedTotal:0,observedCounts:{cars:0},durationHours:1,sourceReference:'UI fixture historical count'}]},events:[],verifications:[]};
   const user={id:'11111111-1111-4111-8111-111111111111',email:'ui-check@example.invalid',displayName:'UI Review',role:'System Administrator',permissions:[],mustChangePassword:false};
   if(p.endsWith('/api/me/preferences')){if(request.method==='PUT')preferencesFixture=JSON.parse(request.postData).dashboard;data={dashboard:preferencesFixture};}
   else if(p.endsWith('/api/mobile/capabilities'))data={transactionalApprovals:true,reviewSourceGuards:true};
   else if(p.endsWith('/api/auth/login'))data={sessionToken:'local-ui-fixture-only',user};
   else if(p.endsWith('/api/auth/me'))data={user};
   else if(p.endsWith('/asset-v-road-network-summary'))data=lengthFixture;
   else if(p.endsWith('/asset-v-road-viewport'))data=url.searchParams.has('myAssessedKm')?{mode:'my-assessment-summary',totalKm:1.5,roadCount:1,sectionCount:1,excludedCaptures:0,todayKm:0,weekKm:1.5,monthKm:1.5,timeZone:'Africa/Johannesburg',history:{daily:[{period:'2026-12-01',km:1.5,roadCount:1,sectionCount:2}],weekly:[{period:'2026-11-30',km:1.5,roadCount:1,sectionCount:2}],monthly:[{period:'2026-12',km:1.5,roadCount:1,sectionCount:2}]}}:url.searchParams.has('overview')?{mode:'overview',total:1,paved:0,gravel:1,other:0,bounds:{west:28.99,east:29.02,south:-23.015,north:-22.99},cells:[{lat:-23.002,lng:29.003,count:1}]}:{mode:'features',features:[{...road,assessmentProgress:'assessed'}],clusters:[],total:1,nextCursor:null};
   else if(p.endsWith('/api/domain-captures'))data={offset:0,limit:25,items:url.searchParams.get('captureType')==='TMH9_VISUAL_DRAFT'?[{id:'44444444-4444-4444-8444-444444444444',asset_id:road.id,capture_type:'TMH9_VISUAL_DRAFT',capture_profile:'road-linear',captured_by:user.id,captured_by_name:'UI registered assessor',captured_at:'2026-12-01T12:00:00Z',created_at:'2026-12-01T12:00:00Z',status:'Staged',payload:{format:'RISKGRID_TMH9_VISUAL_DRAFT_V1',surface:'Gravel',surfaceSubtype:'Earth Road',observedAt:'2026-12-01',roadContext:{roadWidthM:4},ratings:[],attributes:{},notes:'UI fixture saved observations'},evidence_ids:[]}]:[]};
   else if(p.endsWith('/api/roads/engineering/reviews'))data={items:[]};
   else if(p.endsWith('/api/roads/related-structures'))data={offset:0,limit:25,total:1,truncated:false,items:[{id:'55555555-5555-4555-8555-555555555555',asset_tag:'UI-BRIDGE-001',name:'UI fixture bridge',capture_profile:'civil-structure',parent_asset_id:road.id,domain_metadata:{structureType:'Bridge',parentRoadId:road.asset_tag,lengthM:0,widthM:5},condition:'Not recorded',verification_status:'Unverified'}]};
   else if(p.endsWith('/api/reports/assessed-km'))data={roads:{[road.id]:{km:1.5,tag:road.asset_tag,surface:'Earth Road',municipality:'UI municipality',locality:'UI locality'}},assessors:{[user.id]:'UI assessor'},records:[[road.id,user.id,'2026-11-30T12:00:00Z','Earth Road'],[road.id,user.id,'2026-12-01T12:00:00Z','Earth Road']]};
   else if(p.endsWith('/api/app'))data={entity:{id:'22222222-2222-4222-8222-222222222222',name:'UI fixture'},counts:{assets:120,verified:40},fieldProgress:{tmh9Drafts:12,gpsObservations:30,storedPhotos:28},openExceptions:4,pendingApprovals:3};
   else if(p.endsWith('/api/assets/disposals'))data={items:[],total:0,canRestore:true};
   else if(p.endsWith('/api/admin/users'))data={items:[{id:user.id,email:user.email,display_name:user.displayName,role:user.role,active:true}]};
   else if(p.endsWith('/api/admin/roles'))data={items:[{id:user.id,name:user.role,permissions:['*'],active:true}]};
   else if(p.includes('/api/assets')&&!p.includes('/api/assets/'))data={items:[road],total:1,limit:Number(url.searchParams.get('limit')||25),offset:Number(url.searchParams.get('offset')||0)};
   else if(p.includes('/api/assets/')){if(request.method==='PATCH'){metadataPatchCount++;const patch=JSON.parse(request.postData);metadataFixture={...road,revision:patch.revision+1,domain_metadata:patch.domainMetadata};}data=metadataFixture||road;}
   else if(p.includes('/api/documents/'))data=[];
   else data={items:[],total:0,limit:25,offset:0,enabled:false};
   await interceptSend('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/json'},{name:'Access-Control-Allow-Origin',value:'*'},{name:'Access-Control-Allow-Headers',value:'*'},{name:'Access-Control-Allow-Methods',value:'GET, POST, PUT, PATCH, DELETE, OPTIONS'}],body:Buffer.from(JSON.stringify(data)).toString('base64')});
  }
 };
 await send('Network.enable');await send('Network.setBypassServiceWorker',{bypass:true});await send('Network.setCacheDisabled',{cacheDisabled:true});await send('Runtime.enable');await send('Page.enable');await send('Fetch.enable',{patterns:[{urlPattern:'*'}]});
 await send('Page.navigate',{url:'http://127.0.0.1:8765/login'});await waitFor(`document.body?.innerText.includes('Sign in securely')`);
 await shot('signin-desktop',1440,1000);await shot('signin-phone',390,844);
 const overflow=await evaluate('document.documentElement.scrollWidth>innerWidth');if(overflow)throw Error('Sign-in overflows phone viewport');
 await evaluate(`(()=>{for(const [label,value] of [['Email address','ui-check@example.invalid'],['Password','LocalUIFixture!123']]){const e=document.querySelector('input[aria-label="'+label+'"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,value);e.dispatchEvent(new Event('input',{bubbles:true}));}})()`);
 await delay(200);await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText==='Sign in securely').click()`);
 await waitFor(`document.body?.innerText.includes('Road Operations')&&document.querySelector('[data-testid="network-length-total"]')?.innerText.includes('km')&&!document.body?.innerText.includes('Loading recorded road lengths')`);await shot('dashboard-desktop',1440,1000);await shot('dashboard-phone',390,844);
 if(process.env.OFFLINE_MAP_ONLY==='1'){
  await send('Page.navigate',{url:'http://127.0.0.1:8765/offline'});await waitFor(`Array.from(document.querySelectorAll('[role="button"]')).some(e=>e.innerText==='Prepare all roads offline'&&e.getAttribute('aria-disabled')!=='true')`);
  await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText==='Prepare all roads offline').click()`);await waitFor(`!!document.querySelector('[role="dialog"]')`);await evaluate(`Array.from(document.querySelector('[role="dialog"]').querySelectorAll('[role="button"]')).find(e=>e.innerText==='Prepare').click()`);await waitFor(`document.body.innerText.includes('All 1 municipal road geometries verified on this device.')`);
  apiOffline=true;await send('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(Navigator.prototype,'onLine',{get:()=>false});"});
  await send('Page.navigate',{url:'http://127.0.0.1:8765/login'});await waitFor(`!!document.querySelector('input[aria-label="Password"]')`);
  await evaluate(`(()=>{for(const [label,value] of [['Email address','ui-check@example.invalid'],['Password','LocalUIFixture!123']]){const e=document.querySelector('input[aria-label="'+label+'"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,value);e.dispatchEvent(new Event('input',{bubbles:true}));}})()`);await delay(100);await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText==='Sign in securely').click()`);await waitFor(`document.body.innerText.includes('Local notebook:')`);
  await evaluate(`document.querySelector('a[href="/offline-map"]').click()`);await waitFor(`!!document.querySelector('input[aria-label="Find a road on the map"]')`);const before=offlineApiAttempts;
  await evaluate(`(()=>{const e=document.querySelector('input[aria-label="Find a road on the map"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'UI fixture');e.dispatchEvent(new Event('input',{bubbles:true}));})()`);await delay(100);await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText==='Find road').click()`);await waitFor(`document.body.innerText.includes('1 matching records')`);
  await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText==='UI-ROAD-001 - UI fixture road').click()`);await waitFor(`document.body.innerText.includes('Condition: Good')`);await waitFor(`!!document.querySelector('svg polyline[role="button"]')`);
  await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText==='Inspect road').click()`);await waitFor(`document.body.innerText.includes('Saved GIS record.')`);await shot('offline-map-phone',390,844);if(offlineApiAttempts!==before)throw Error('Saved map queried the network while offline');
  const results={fixtureDataOnly:true,preparedCoverageVerified:true,coldReloadPasswordUnlock:true,savedGeometryAndNameSearch:true,cachedConditionAndDetails:true,noOfflineApiCalls:true,errors};fs.writeFileSync(path.join(out,'offline-map-results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));if(errors.length)throw Error('Offline map runtime exceptions');return;
 }
 if(process.env.BACKUP_ONLY==='1'){
  const rows=`new Promise((resolve,reject)=>{const r=indexedDB.open('assetvroads-encrypted-notebook-v1',1);r.onsuccess=()=>{const db=r.result,tx=db.transaction('rows','readonly'),q=tx.objectStore('rows').getAll();q.onsuccess=()=>{resolve(q.result);db.close();};q.onerror=()=>reject(q.error);};r.onerror=()=>reject(r.error);})`;
  await send('Page.navigate',{url:'http://127.0.0.1:8765/road/33333333-3333-4333-8333-333333333333'});await waitFor(`(async()=>((await ${rows}).some(row=>row.id==='asset:33333333-3333-4333-8333-333333333333')))()`);
  await send('Page.navigate',{url:'http://127.0.0.1:8765/offline'});await waitFor(`document.body.innerText.includes('Encrypted notebook backup')`);
  await evaluate(`(()=>{const original=URL.createObjectURL;URL.createObjectURL=blob=>{window.__fixtureBackupBlob=blob;return original(blob);};for(const label of ['Backup offline passphrase','Confirm backup passphrase']){const e=document.querySelector('input[aria-label="'+label+'"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'Fixture backup secret!123');e.dispatchEvent(new Event('input',{bubbles:true}));}})()`);
  await delay(100);await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText==='Download encrypted backup').click()`);await waitFor(`document.body.innerText.includes('Encrypted notebook backup prepared.')`);
  const encrypted=await evaluate('window.__fixtureBackupBlob.text()');if(encrypted.includes('UI fixture road')||encrypted.includes('Fixture backup secret!123'))throw Error('Backup contains plaintext field data');fixtureBackupPath=path.join(out,'backup-fixture.json');fs.writeFileSync(fixtureBackupPath,encrypted);
  await send('Page.setInterceptFileChooserDialog',{enabled:true});
  const restore=async()=>{await evaluate(`(()=>{const e=document.querySelector('input[aria-label="Backup offline passphrase"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'Fixture backup secret!123');e.dispatchEvent(new Event('input',{bubbles:true}));})()`);await delay(100);await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText==='Restore encrypted backup').click()`);await waitFor(`!!document.querySelector('[role="dialog"]')`);await evaluate(`Array.from(document.querySelector('[role="dialog"]').querySelectorAll('[role="button"]')).find(e=>e.innerText==='Restore').click()`);await waitFor(`!!document.querySelector('input[type=file]')`);const documentNode=await send('DOM.getDocument'),inputNode=await send('DOM.querySelector',{nodeId:documentNode.root.nodeId,selector:'input[type=file]'});await send('DOM.setFileInputFiles',{files:[fixtureBackupPath],nodeId:inputNode.nodeId});};
  await restore();await waitFor(`document.body.innerText.includes('Restoration will not overwrite them.')`);
  // Delete only this isolated Chrome profile's generated fixture rows.
  await evaluate(`new Promise((resolve,reject)=>{const r=indexedDB.open('assetvroads-encrypted-notebook-v1',1);r.onsuccess=()=>{const db=r.result,tx=db.transaction('rows','readwrite');tx.objectStore('rows').clear();tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);};})`);
  const headers=`new Promise(resolve=>{const r=indexedDB.open('assetvroads-encrypted-notebook-v1',1);r.onsuccess=()=>{const db=r.result,q=db.transaction('headers','readonly').objectStore('headers').getAll();q.onsuccess=()=>{resolve(JSON.stringify(q.result));db.close();};};})`,beforeHeader=await evaluate(headers);
  await restore();await waitFor(`document.body.innerText.includes('Encrypted notebook restored: 1 saved roads')`);
  if(beforeHeader!==await evaluate(headers))throw Error('Restore replaced offline access keys or wrappers');
  await shot('notebook-backup-phone',390,844);const results={fixtureDataOnly:true,encryptedBackup:true,existingRecordsPreserved:true,emptyNotebookRestored:true,currentOfflineAccessPreserved:true,errors};fs.writeFileSync(path.join(out,'backup-results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));if(errors.length)throw Error('Backup browser runtime exceptions');return;
 }
 if(process.env.CONTINUATION_ONLY==='1'){
  await send('Page.navigate',{url:'http://127.0.0.1:8765/preferences'});await waitFor(`document.body.innerText.includes('Assessed kilometres & history')`);
  await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).filter(e=>e.innerText==='Visible - hide')[5].click()`);
  await waitFor(`Array.from(document.querySelectorAll('[role="button"]')).some(e=>e.innerText==='Save'&&e.getAttribute('aria-disabled')!=='true')`);await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText==='Save').click()`);await waitFor(`document.body.innerText.includes('Dashboard saved to your account.')`);
  await send('Page.navigate',{url:'http://127.0.0.1:8765/'});await waitFor(`document.querySelector('[data-testid="dashboard-widget-map"]')&&!document.querySelector('[data-testid="dashboard-widget-proclamation"]')`);
  await send('Page.navigate',{url:'http://127.0.0.1:8765/validation'});await waitFor(`document.body.innerText.includes('1 records without observed GPS')`);await shot('validation-phone',390,844);if(await evaluate('document.documentElement.scrollWidth>innerWidth'))throw Error('Validation phone overflow');
  await send('Page.navigate',{url:'http://127.0.0.1:8765/approvals'});await waitFor(`document.body.innerText.includes('Approval Requests')`);if(await evaluate(`document.body.innerText.includes('Assessment reviews')`))throw Error('Engineering extras visible in governed approvals');
  await send('Page.navigate',{url:'http://127.0.0.1:8765/reports'});await waitFor(`document.body.innerText.includes('Field report library')`);await shot('reports-phone',390,844);if(await evaluate('document.documentElement.scrollWidth>innerWidth'))throw Error('Reports phone overflow');
  await send('Page.navigate',{url:'http://127.0.0.1:8765/capture'});await waitFor(`!!document.querySelector('[role="checkbox"][aria-label="Select UI-ROAD-001 for assignment"]')`);await evaluate(`document.querySelector('[role="checkbox"][aria-label="Select UI-ROAD-001 for assignment"]').click()`);await waitFor(`document.body.innerText.includes('1 / 100 roads selected across register pages')`);
  await send('Browser.grantPermissions',{permissions:['geolocation'],origin:'http://127.0.0.1:8765'});await send('Emulation.setGeolocationOverride',{latitude:-24,longitude:29,accuracy:4});
  await send('Page.navigate',{url:'http://127.0.0.1:8765/record-track?id=33333333-3333-4333-8333-333333333333'});await waitFor(`Array.from(document.querySelectorAll('[role="button"]')).some(e=>e.innerText==='Start recording'&&e.getAttribute('aria-disabled')!=='true')`);
  await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText==='Start recording').click()`);await waitFor(`document.body.innerText.includes('1 points')`);await delay(1500);await send('Emulation.setGeolocationOverride',{latitude:-24,longitude:29.0001,accuracy:4});await waitFor(`document.body.innerText.includes('2 points')`);await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText==='Pause').click()`);await shot('record-track-phone',390,844);await delay(1200);await send('Page.reload');await waitFor(`document.body.innerText.includes('2 points')`);if(await evaluate(`Object.values(localStorage).some(value=>value.includes('ROAD_FIELD_TRACK_OBSERVATION')||value.includes('acceptedAccuracySumM'))`))throw Error('Unencrypted GPS track leaked to localStorage');
  await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText==='Use this track').click()`);await waitFor(`document.body.innerText.includes('Matching GPS road-track server receipt received.')`);if(metadataPatchCount!==1)throw Error('GPS track was not applied exactly once');await send('Page.reload');await waitFor(`document.body.innerText.includes('Matching GPS road-track server receipt received.')`);if(metadataPatchCount!==1)throw Error('Received GPS track was replayed on reload');
  const results={fixtureDataOnly:true,dashboardPreferenceApplied:true,validation:true,governedApprovals:true,reportsLanding:true,bulkSelection:true,observedGpsTrack:true,encryptedGpsQueueReceipt:true,noDuplicateGpsUpdate:true,errors};fs.writeFileSync(path.join(out,'continuation-results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));if(errors.length)throw Error('Continuation browser runtime exceptions');return;
 }
 if(process.env.WORKSPACES_ONLY==='1'){

  await send('Page.navigate',{url:'http://127.0.0.1:8765/inventory'});await waitFor(`document.body.innerText.includes('registered road and structure records')&&document.body.innerText.includes('UI-ROAD-001')`);
  await shot('inventory-phone',390,844);if(await evaluate('document.documentElement.scrollWidth>innerWidth'))throw Error('Inventory phone overflow');
  await evaluate(`document.querySelector('[aria-label="Select road UI-ROAD-001"]').click()`);await waitFor(`document.querySelector('[aria-label="Edit selected"]')?.getAttribute('aria-disabled')!=='true'`);
  await evaluate(`document.querySelector('[aria-label="Columns"]').click()`);await waitFor(`!!document.querySelector('[role="checkbox"][aria-label="Control risk"]')`);await evaluate(`document.querySelector('[role="checkbox"][aria-label="Control risk"]').click()`);
  await evaluate(`document.querySelector('[aria-label="Recycle bin"]').click()`);await waitFor(`document.body.innerText.includes('The recycle bin contains no proposed or disposed roads.')`);await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText==='Close recycle bin').click()`);
  await shot('inventory-desktop',1440,1000);
  await send('Page.navigate',{url:'http://127.0.0.1:8765/capture'});await waitFor(`document.body.innerText.includes('All road records')&&document.body.innerText.includes('UI-ROAD-001')`);
  await evaluate(`Array.from(document.querySelectorAll('[role="tab"]')).find(e=>e.innerText==='Re-assessments').click()`);await waitFor(`document.body.innerText.includes('Road re-assessments')`);
  await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText.startsWith('Re-assess ')).click()`);await waitFor(`!!document.querySelector('[aria-label="Road segment status \u00b7 Required"]')`);
  await shot('road-status-phone',390,844);
  await evaluate(`document.querySelector('[aria-label="Road segment status \u00b7 Required"]').click()`);await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText==='Upgrade to Paved').click()`);await waitFor(`!!document.querySelector('[aria-label="Paved extent \u00b7 Required"]')`);await shot('paving-reassessment-phone',390,844);
  await send('Page.navigate',{url:'http://127.0.0.1:8765/administration'});await waitFor(`document.body.innerText.includes('Manage users')&&document.body.innerText.includes('Roles & permissions')`);await shot('administration-desktop',1440,1000);await shot('administration-phone',390,844);
  const results={fixtureDataOnly:true,inventorySelection:true,columnControls:true,recycleBin:true,statusReassessment:true,pavingReassessment:true,administrationLanding:true,errors};fs.writeFileSync(path.join(out,'workspaces-results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));if(errors.length)throw Error('Workspace browser runtime exceptions');return;
 }
 if(process.env.REPLICA_ONLY==='1'){
  await waitFor(`!!document.querySelector('[data-testid="browser-network-map"]')`);
  const layout=await evaluate(`(()=>{const map=document.querySelector('[data-testid="browser-network-map"]'),cards=document.querySelector('[data-testid="network-length-total"]');return {mapAfterCards:!!(cards.compareDocumentPosition(map)&Node.DOCUMENT_POSITION_FOLLOWING),headerHeight:document.querySelector('[aria-label="Open navigation"]')?.closest('[style*="min-height"]')?.getBoundingClientRect().height,text:document.body.innerText};})()`);
  if(!layout.mapAfterCards||!layout.text.includes('Unpaved roads')||layout.text.includes('Operational overview')||layout.text.includes('Welcome, UI Review'))throw Error('Landing page differs from required map-first layout');
  await waitFor(`document.querySelector('[data-testid="assessor-progress-panel"]')?.innerText.includes('1 recorded daily periods')`);
  for(const label of ['Weekly','Monthly','Daily']){await evaluate(`Array.from(document.querySelector('[data-testid="assessor-progress-panel"]').querySelectorAll('[role="button"]')).find(e=>e.innerText===${JSON.stringify(label)}).click()`);await waitFor(`document.querySelector('[data-testid="assessor-progress-panel"]')?.innerText.includes('1 recorded '+${JSON.stringify(label.toLowerCase())}+' periods')`);}
  await evaluate(`document.querySelector('[data-testid="assessor-progress-panel"]').scrollIntoView({block:'start'})`);await shot('assessor-progress-phone',390,844);await shot('assessor-progress-desktop',1440,1000);
  await evaluate(`document.querySelector('[data-testid="network-length-total"]').scrollIntoView({block:'start'})`);
  await shot('replica-landing-phone',390,844);await shot('replica-landing-desktop',1440,1000);
  await send('Page.reload');await waitFor(`document.body?.innerText.includes('Road Operations')&&document.querySelector('[data-testid="network-length-total"]')?.innerText.includes('km')`);
  if(await evaluate(`!!document.querySelector('input[aria-label="Password"]')`))throw Error('Remembered session did not survive reload');
  const passwordStored=await evaluate(`JSON.stringify(Object.entries(localStorage)).includes('LocalUIFixture!123')||JSON.stringify(Object.entries(sessionStorage)).includes('LocalUIFixture!123')`);
  if(passwordStored)throw Error('Password leaked to browser storage');
  await send('Page.addScriptToEvaluateOnNewDocument',{source:'const realNow=Date.now.bind(Date);Date.now=()=>realNow()+12*60*60*1000+1000;'});await send('Page.reload');await waitFor(`!!document.querySelector('input[aria-label="Password"]')&&document.body?.innerText.includes('Sign in securely')`);
  await waitFor(`document.querySelector('input[aria-label="Email address"]')?.value==='ui-check@example.invalid'`);
  const results={expiredSessionRequiresSignIn:true,recentEmailRetained:true,fixtureDataOnly:true,personalHistoryTabs:true,mapDirectlyAfterKilometres:true,unpavedLabel:true,sessionRestoredAfterReload:true,noPasswordInBrowserStorage:true,errors};fs.writeFileSync(path.join(out,'replica-results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));if(errors.length)throw Error('Browser runtime exceptions');return;
 }
 await evaluate(`document.querySelector('[data-testid="network-length-gravel"]').click()`);await waitFor(`document.body?.innerText.includes('Ashfield')&&document.body?.innerText.includes('Reflect')&&document.body?.innerText.includes('Lock')`);await shot('network-length-gravel-expanded',390,844);
 await evaluate(`document.querySelector('[data-testid="network-length-paved"]').click()`);await waitFor(`document.body?.innerText.includes('Block Paved')&&document.body?.innerText.includes('Flex Pave')&&document.body?.innerText.includes('Concrete')`);
 await evaluate(`document.querySelector('[data-testid="network-length-total"]').click()`);await shot('network-length-expanded-desktop',1440,1000);
 await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await waitFor(`!!document.querySelector('a[href="/roads"]')`);await evaluate(`document.querySelector('a[href="/roads"]').click()`);
 await waitFor(`document.body?.innerText.includes('UI fixture road')`);await shot('register-desktop',1440,1000);await shot('register-phone',390,844);
 const registerOverflow=await evaluate('document.documentElement.scrollWidth>innerWidth');if(registerOverflow)throw Error('Register overflows phone viewport');
 await evaluate(`document.querySelector('a[aria-label="View map for UI fixture road"]').click()`);
 await waitFor(`!!document.querySelector('[data-testid="recorded-road-geometry"]')&&location.search.includes('section=map')&&document.body?.innerText.includes('Recorded geometry view.')`);
 await shot('road-name-map-phone',390,844);
 if(process.env.ROAD_MAP_ONLY==='1'){if(errors.length)throw Error('Browser runtime exceptions');console.log(JSON.stringify({fixtureDataOnly:true,roadNameOpensMap:true,errors}));return;}
 await evaluate(`Array.from(document.querySelectorAll('a')).find(e=>e.innerText==='Back to Roads & Structures').click()`);
 await waitFor(`!!document.querySelector('a[aria-label="View map for UI fixture road"]')`);
 await evaluate(`Array.from(document.querySelectorAll('a')).find(e=>e.innerText.includes('Open Asset360')).click()`);await waitFor(`document.body?.innerText.includes('verification confidence')`);await shot('asset360-phone',390,844);await shot('asset360-desktop',1440,1000);
 await waitFor(`document.body?.innerText.includes('UI registered assessor')`);
 await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText.startsWith('TMH 9 assessment')).click()`);
 await waitFor(`document.body?.innerText.includes('Saved assessment road details')&&document.body?.innerText.includes('No official result returned')`);
 await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText.startsWith('TMH 9 assessment')).scrollIntoView({block:'start'})`);await shot('asset360-saved-assessment-phone',390,844);
 await evaluate(`Array.from(document.querySelectorAll('[role="tab"]')).find(e=>e.innerText==='Linked structures').click()`);await waitFor(`document.body?.innerText.includes('UI fixture bridge')`);
 await evaluate(`Array.from(document.querySelectorAll('[role="tab"]')).find(e=>e.innerText==='Traffic observations').click()`);await waitFor(`document.body?.innerText.includes('UI fixture historical count')`);
 await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await delay(200);
 await waitFor(`!!document.querySelector('a[href="/reports"]')`);await evaluate(`document.querySelector('a[href="/reports"]').click()`);
 await waitFor(`document.body?.innerText.includes('Road Network Register - complete')`);
 await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText==='Road Network Register - complete').click()`);
 await waitFor(`document.body?.innerText.includes('Generate Road Network Register - complete?')`);await shot('report-confirmation',1440,1000);
 await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText==='Cancel').click()`);
 await waitFor(`!document.body?.innerText.includes('Generate Road Network Register - complete?')`);
 await evaluate(`document.querySelector('a[href="/assessed-km"]').click()`);
 await waitFor(`document.body?.innerText.includes('Distinct assessed road length')&&document.body?.innerText.includes('UI assessor')`);
 await shot('assessed-km-desktop',1440,1000);await shot('assessed-km-phone',390,844);
 if(await evaluate('document.documentElement.scrollWidth>innerWidth'))throw Error('Assessed kilometres overflows phone viewport');
 await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await delay(200);
 await evaluate(`document.querySelector('a[href="/network-map"]').click()`);
 await waitFor(`!!document.querySelector('[data-testid="browser-network-map"]')&&document.body?.innerText.includes('Cluster numbers')`);
 await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText==='Search this map area').click()`);
 await waitFor(`!!document.querySelector('polyline[aria-label="Inspect UI-ROAD-001"]')`);
 if(!await evaluate(`!!document.querySelector('polyline[stroke="#84CC16"]')`))throw Error('Website progress/surface map colours are missing');
 await evaluate(`document.querySelector('polyline[aria-label="Inspect UI-ROAD-001"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))`);
 await waitFor(`document.body?.innerText.includes('Open Asset360 and field workflows')`);
 await evaluate(`document.querySelector('[data-testid="browser-network-map"]').scrollIntoView({block:'start'})`);await shot('network-map-desktop',1440,1000);await shot('network-map-phone',390,844);
 if(await evaluate('document.documentElement.scrollWidth>innerWidth'))throw Error('Browser network map overflows phone viewport');
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await waitFor(`!!document.querySelector('[data-testid="role-navigation"] a[href="/reports?section=audit"]')`);
 await evaluate(`document.querySelector('[data-testid="role-navigation"] a[href="/reports?section=audit"]').click()`);
 await waitFor(`document.body?.innerText.includes('Road Evidence Audit')&&!document.body?.innerText.includes('Road Network Register - complete')`);await shot('audit-role-navigation-phone',390,844);
 await evaluate(`document.querySelector('[data-testid="role-navigation"] a[href="/reports"]').click()`);
 await waitFor(`document.body?.innerText.includes('Road Network Register - complete')`);
 await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await delay(200);
 await evaluate(`document.querySelector('a[href="/capture"]').click()`);
 await waitFor(`Array.from(document.querySelectorAll('[role="button"]')).some(e=>e.innerText==='TMH 9 visual assessment')`);
 await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.innerText==='TMH 9 visual assessment').click()`);
 await waitFor(`!!Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.getAttribute('aria-label')?.startsWith('Road surface classification'))`);
 async function choose(prefix,option){await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.getAttribute('aria-label')?.startsWith(`+JSON.stringify(prefix)+`)).click()`);await evaluate(`Array.from(document.querySelectorAll('[role="button"]')).find(e=>e.getAttribute('aria-label')===`+JSON.stringify(option)+`).click()`);}
 await choose('Road surface classification','Paved \u00b7 Block pavement');
 await waitFor(`document.body?.innerText.includes('TMH 9 Part D')`);
 await shot('block-assessment-phone',390,844);
 if(await evaluate('document.documentElement.scrollWidth>innerWidth'))throw Error('Block assessment overflows phone viewport');
 await choose('Road surface classification','Paved \u00b7 Concrete pavement');
 await waitFor(`document.body?.innerText.includes('TMH 9 Part C')`);
 await choose('Concrete construction type','Continuously reinforced (CRC)');await shot('concrete-assessment-phone',390,844);
 if(await evaluate('document.documentElement.scrollWidth>innerWidth'))throw Error('Concrete assessment overflows phone viewport');
 const results={screenshots:out,fixtureDataOnly:true,signInPhoneOverflow:overflow,registerPhoneOverflow:registerOverflow,kilometreHeadlinesAndSurfaceDropdowns:true,populatedRegisterAndAsset360:true,reportConfirmationOpenedAndCancelled:true,roleAuditAndReportNavigation:true,blockAndConcreteFormsOpened:true,errors};fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));
 if(errors.length)throw Error('Browser runtime exceptions');
}
main().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>{if(ws?.readyState===1)ws.send(JSON.stringify({id:++seq,method:'Browser.close'}));ws?.close();chrome?.kill();chrome?.unref();server.closeAllConnections();server.close();setTimeout(()=>process.exit(process.exitCode||0),1500).unref();});
