import { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Link } from 'expo-router';
import { Action, styles } from './components';
import { ApiError, errorMessage } from './api';
import { useSession } from './session';
import type { RecordData } from './workspace-api';
export function WorkspaceBack(){return <Link href="/(tabs)/more" style={styles.link}>Back to workspace</Link>;}
export const display=(value:unknown)=>value==null?'Not recorded':String(value);
const label=(key:string)=>key.replaceAll('_',' ').replace(/([a-z])([A-Z])/g,'$1 $2');
export function RecordDetails({record,depth=0}:{record:RecordData;depth?:number}){
 return <View style={{gap:8}}>{Object.entries(record).filter(([key])=>!['entity_id','password_hash','token_hash','secret_id','config'].includes(key)).map(([key,value])=><View key={key} style={{paddingLeft:depth?12:0}}><Text style={{fontWeight:'600',color:'#133d35'}}>{label(key)}</Text>{value&&typeof value==='object'?depth<4?<RecordDetails record={Array.isArray(value)?Object.fromEntries(value.map((item,index)=>[String(index+1),item])):value as RecordData} depth={depth+1}/>:<Text>{JSON.stringify(value)}</Text>:<Text selectable style={styles.body}>{display(value)}</Text>}</View>)}</View>;
}
export function useOperation(){
 const {session,expire}=useSession();const lock=useRef(false);const [busy,setBusy]=useState(false);const [uncertain,setUncertain]=useState(false);const [message,setMessage]=useState('');
 async function run(work:()=>Promise<unknown>,success:string,refresh?:()=>void){if(lock.current||uncertain)return;lock.current=true;setBusy(true);setMessage('');try{await work();setMessage(success);refresh?.();}catch(error){if(error instanceof ApiError&&error.status===401&&session)expire(session.sessionToken);const unknown=error instanceof ApiError&&(error.status===0||error.status>=500);setUncertain(unknown);setMessage((error instanceof ApiError?errorMessage(error):error instanceof Error?error.message:'The action failed.')+(unknown?' Result is uncertain. Refresh server records before another action.':''));}finally{lock.current=false;setBusy(false);}}
 return {run,busy,uncertain,message,reset:()=>{setUncertain(false);setMessage('');}};
}
export function OperationNotice({operation}:{operation:ReturnType<typeof useOperation>}){return operation.message?<Text accessibilityRole="alert" style={styles.body}>{operation.message}</Text>:null;}
export function LoadState({loading,error,retry}:{loading:boolean;error?:string;retry:()=>void}){return <>{loading&&<Text>Loading�</Text>}{error&&<Text accessibilityRole="alert" style={styles.error}>{error}</Text>}<Action label="Refresh" onPress={retry}/></>;}
