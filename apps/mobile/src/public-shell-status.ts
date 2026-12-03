export type PublicShellStatus={complete:boolean;cached:number;total:number};
export async function publicShellStatus(repair=false):Promise<PublicShellStatus>{
 if(!('serviceWorker' in navigator))throw Error('Offline app caching is unavailable in this browser.');
 const registration=await navigator.serviceWorker.getRegistration('/');
 const worker=registration?.active;
 if(!worker)throw Error('Reload online to install offline app files.');
 return new Promise((resolve,reject)=>{
  const channel=new MessageChannel();
  const timer=setTimeout(()=>{channel.port1.close();reject(Error('Offline app verification timed out. Saved work is retained.'));},repair?90000:15000);
  channel.port1.onmessage=event=>{
   clearTimeout(timer);channel.port1.close();const value=event.data;
   if(value?.type!=='done'||typeof value.complete!=='boolean'||!Number.isSafeInteger(value.cached)||!Number.isSafeInteger(value.total)||value.cached<0||value.cached>value.total||value.total<1||value.complete!==(value.cached===value.total)){reject(Error('Offline app files could not be verified. Saved work is retained.'));return;}
   resolve({complete:value.complete,cached:value.cached,total:value.total});
  };
  try{worker.postMessage({type:repair?'ASSETV_SHELL_REPAIR':'ASSETV_SHELL_STATUS'},[channel.port2]);}
  catch{clearTimeout(timer);channel.port1.close();reject(Error('Offline app worker is unavailable. Saved work is retained.'));}
 });
}
