import {mutationsBlocked} from './preview-policy';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Text} from 'react-native';
import {Link} from 'expo-router';
import {Action,Card,styles} from './components';
import {api,useSession} from './session';
import {useNotebook} from './notebook';
import {useRemote} from './use-remote';
import {readRoadMetadataRecords,writeRoadMetadataRecord} from './evidence-vault';
import {roadMetadataRecord,runRoadMetadataQueue,type RoadMetadataRecord} from './road-metadata-queue';
import {automaticOfflineReady} from './automatic-offline';
import {subscribeRoadMetadataChanges} from './road-metadata-events';
import {can} from './workflows';
export function RoadMetadataStatus({assetId}:{assetId?:string}){const {session,preview,expire}=useSession(),{owner}=useNotebook(),token=session?.sessionToken||'',[busy,setBusy]=useState(false),[message,setMessage]=useState(''),lock=useRef(false),current=useRef(token);current.current=token;
 const load=useCallback(async()=>{if(!owner)return {items:[] as RoadMetadataRecord[],invalid:0};const rows=await readRoadMetadataRecords(owner),items:RoadMetadataRecord[]=[];let invalid=rows.unrecoverable.length;for(const row of rows){try{const item=roadMetadataRecord(row);if(!assetId||item.data.assetId===assetId)items.push(item);}catch{invalid++;}}return {items,invalid};},[owner,assetId]);
 const remote=useRemote('road-metadata:'+owner?.entityId+':'+(assetId||''),owner&&automaticOfflineReady(owner)?token:'',load),retry=useRef(remote.retry);retry.current=remote.retry;
 useEffect(()=>subscribeRoadMetadataChanges(()=>retry.current()),[token,owner?.entityId,assetId]);
 async function sync(){if(lock.current||!owner||!session||preview)return;lock.current=true;setBusy(true);try{const result=await runRoadMetadataQueue(owner,token,{read:readRoadMetadataRecords,write:writeRoadMetadataRecord,me:api.me,asset:api.asset360,edit:api.editAsset,active:async()=>!mutationsBlocked()&&current.current===token&&automaticOfflineReady(owner)},20);setMessage(result.sent+' GPS track updates confirmed; '+result.waiting+' waiting; '+result.conflicts+' need review.');}catch(error){if((error as {status?:number}).status===401)expire(token);setMessage(error instanceof Error?error.message:'Queued GPS updates were retained.');}finally{lock.current=false;setBusy(false);remote.retry();}}
 if(!remote.data?.items.length&&!remote.data?.invalid)return null;
 const allowed=!!session&&!preview&&can(session.user,'assets.write');
 return <Card title="GPS track updates">{remote.data?.items.map(item=><Card key={item.id+':'+item.generation} title={item.data.assetTag}><Text>{item.data.state} · {Number(item.data.domainMetadata.lengthKm).toFixed(3)} km</Text>{!!item.data.message&&<Text>{item.data.message}</Text>}<Link href={{pathname:'/road/[id]',params:{id:item.data.assetId}}} style={styles.link}>Review current road</Link></Card>)}{!!remote.data?.invalid&&<Text>{remote.data.invalid} retained road updates could not be authenticated. Their encrypted bytes were preserved.</Text>}<Action label="Synchronise GPS track updates" disabled={busy||!allowed} onPress={()=>void sync()}/>{!!message&&<Text accessibilityRole="status">{message}</Text>}</Card>;
}
