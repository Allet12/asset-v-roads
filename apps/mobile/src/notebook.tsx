import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, useSession } from './session';
import { apiConfig } from './config';
import type { VaultOwner } from './workflows';
const Context=createContext<{owner?:VaultOwner;error:string;retry:()=>void}>({error:'',retry:()=>{}});
export function NotebookProvider({children}:{children:ReactNode}){
 const [attempt,setAttempt]=useState(0);
 const {session}=useSession();const token=session?.sessionToken;const userId=session?.user.id;
 const [state,setState]=useState<{token?:string;owner?:VaultOwner;error:string}>({error:''});
 useEffect(()=>{let active=true;if(!token||!userId){setState({error:''});return;}
  void api.workspace(token).then(workspace=>{if(active)setState({token,owner:{userId,entityId:workspace.id,project:apiConfig.baseUrl.replace(/\/$/,'')},error:''});}).catch(()=>{if(active)setState({token,error:'Connect once after sign-in to verify this workspace before opening encrypted drafts.'});});
  return ()=>{active=false;};
 },[token,userId,attempt]);
 const current=state.token===token?state:{error:'Verifying encrypted notebook identity...'};
 return <Context.Provider value={{...current,retry:()=>setAttempt(value=>value+1)}}>{children}</Context.Provider>;
}
export function LocalNotebookProvider({owner,children}:{owner:VaultOwner;children:ReactNode}){return <Context.Provider value={{owner,error:'',retry:()=>{}}}>{children}</Context.Provider>;}
export const useNotebook=()=>useContext(Context);
