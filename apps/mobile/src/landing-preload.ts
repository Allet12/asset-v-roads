// Independent requests publish independently: a map failure must never discard
// a successful kilometre summary or delay saving it to the encrypted cache.
export async function preloadLanding<T extends Record<string,()=>Promise<unknown>>>(loads:T,publish:(key:keyof T,value:unknown)=>Promise<void>,valid:()=>boolean){
 return Promise.allSettled(Object.entries(loads).map(async([key,load])=>{const value=await load();if(valid())await publish(key,value);}));
}
