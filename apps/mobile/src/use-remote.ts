import { useEffect, useState } from 'react';
import { ApiError, errorMessage } from './api';
import { useSession } from './session';
export function useRemote<T>(key:string,token:string,load:(signal:AbortSignal)=>Promise<T>){
 const {expire}=useSession();const [attempt,retry]=useState(0);const [state,setState]=useState<{key:string;token:string;attempt:number;data?:T;error?:string}>({key:'',token:'',attempt:-1});
 useEffect(()=>{const controller=new AbortController();setState({key,token,attempt});if(token)void load(controller.signal).then(data=>{if(!controller.signal.aborted)setState({key,token,attempt,data});}).catch(error=>{if(controller.signal.aborted)return;if(error instanceof ApiError&&error.status===401)expire(token);setState({key,token,attempt,error:errorMessage(error)});});return ()=>controller.abort();},[key,token,load,expire,attempt]);
 const current=state.key===key&&state.token===token&&state.attempt===attempt?state:undefined;
 return {data:current?.data,error:current?.error,loading:!!token&&!current?.data&&!current?.error,retry:()=>retry(value=>value+1)};
}
