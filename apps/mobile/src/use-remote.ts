import { useEffect, useState } from 'react';
import { ApiError, errorMessage } from './api';
import { useSession } from './session';
import {cachedRemote,readRemote} from './remote-cache';
export function useRemote<T>(key:string,token:string,load:(signal:AbortSignal)=>Promise<T>){
 const {expire}=useSession();const [attempt,retry]=useState(0);const [state,setState]=useState<{key:string;token:string;attempt:number;data?:T;error?:string;errorCode?:string;errorStatus?:number}>({key:'',token:'',attempt:-1});
 useEffect(()=>{let alive=true;setState({key,token,attempt,data:cachedRemote<T>(token,key)?.data});if(token)void readRemote(token,key,load,attempt>0).then(data=>{if(alive)setState({key,token,attempt,data});}).catch(error=>{if(!alive)return;if(error instanceof ApiError&&error.status===401)expire(token);setState({key,token,attempt,data:cachedRemote<T>(token,key)?.data,error:errorMessage(error),errorCode:error instanceof ApiError?error.code:'UNKNOWN',errorStatus:error instanceof ApiError?error.status:0});});return ()=>{alive=false;};},[key,token,load,expire,attempt]);
 const current=state.key===key&&state.token===token&&state.attempt===attempt?state:undefined;
 const data=current?.data??(token?cachedRemote<T>(token,key)?.data:undefined);
 return {data,error:current?.error,errorCode:current?.errorCode,errorStatus:current?.errorStatus,loading:!!token&&!data&&!current?.error,retry:()=>retry(value=>value+1)};
}
