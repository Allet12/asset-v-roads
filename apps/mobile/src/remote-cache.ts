type Entry={data?:unknown;at:number;pending?:Promise<unknown>};
const entries=new Map<string,Entry>();
const scoped=(token:string,key:string)=>JSON.stringify([token,key]);
export function clearRemoteCache(){entries.clear();}
// Mutations invalidate freshness, while retaining verified values for display.
// Replacing entries also prevents an older in-flight read from refilling them.
export function invalidateRemoteCache(){for(const [id,entry] of entries)entries.set(id,{data:entry.data,at:0});}
export function primeRemote(token:string,key:string,data:unknown,at:number){if(token&&Number.isFinite(at)&&at<=Date.now())entries.set(scoped(token,key),{data,at});}
export function cachedRemote<T>(token:string,key:string):{data?:T;at:number}|undefined{return entries.get(scoped(token,key)) as {data?:T;at:number}|undefined;}
export async function readRemote<T>(token:string,key:string,load:(signal:AbortSignal)=>Promise<T>,force=false):Promise<T>{
 const id=scoped(token,key),existing=entries.get(id);if(existing?.pending)return existing.pending as Promise<T>;
 if(!force&&existing?.data!==undefined&&Date.now()-existing.at<180000)return existing.data as T;
 if(entries.size>=32&&!entries.has(id))entries.delete(entries.keys().next().value!);
 const entry:Entry={data:existing?.data,at:existing?.at||0};entries.set(id,entry);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
 entry.pending=load(controller.signal).then(data=>{if(entries.get(id)===entry){entry.data=data;entry.at=Date.now();}return data;}).finally(()=>{clearTimeout(timer);entry.pending=undefined;});
 return entry.pending as Promise<T>;
}
