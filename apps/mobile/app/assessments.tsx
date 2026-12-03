import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { Link, useLocalSearchParams } from 'expo-router';
import { Action, Card, Page, styles } from '../src/components';
import { api, useSession } from '../src/session';
import { useRemote } from '../src/use-remote';
import { canAmend, type CaptureRecord } from '../src/workspace-api';
import { LoadState, RecordDetails, WorkspaceBack } from '../src/workspace-ui';
import { AssessmentForm } from '../src/assessment-flows';
import type { CaptureKind } from '../src/assessment-fields';
export default function Assessments(){
 const {session}=useSession();const token=session?.sessionToken||'';const params=useLocalSearchParams<{assetId?:string}>();
 const [offset,setOffset]=useState(0);const [mine,setMine]=useState(true);const [selected,setSelected]=useState<CaptureRecord>();const [editing,setEditing]=useState(false);
 const load=useCallback((signal:AbortSignal)=>api.captureHistory(token,offset,params.assetId||'',mine,signal),[token,offset,mine,params.assetId]);
 const remote=useRemote('assessments:'+offset+':'+mine+':'+params.assetId,token,load);
 const roadLoad=useCallback((signal:AbortSignal)=>api.asset360(token,selected?.asset_id||'',signal),[token,selected?.asset_id]);
 const capabilityLoad=useCallback((signal:AbortSignal)=>api.mobileCapabilities(token,signal),[token]);const capability=useRemote('amend-capabilities',token,capabilityLoad);
 const road=useRemote('amend-asset:'+selected?.asset_id,editing?token:'',roadLoad);
 return <Page title="Saved assessments" description="Original observations, server status and preserved correction history." notice="Saved does not mean engineering approved"><WorkspaceBack/>
 <Action label={mine?'Show all authorised assessments':'Show only my assessments'} onPress={()=>{setMine(value=>!value);setOffset(0);setSelected(undefined);setEditing(false);}} disabled={editing}/>
 {editing&&selected?<>{road.loading&&<Text>Loading asset...</Text>}{road.error&&<Text style={styles.error}>{road.error}</Text>}{road.data&&<AssessmentForm asset={road.data} kind={selected.capture_type as CaptureKind} amend={selected} onClose={()=>{setEditing(false);setSelected(undefined);remote.retry();}}/>}</>:<>
 <LoadState {...remote}/>
 {selected?<Card title={selected.capture_type.replaceAll('_',' ')}><RecordDetails record={selected}/><Link href={{pathname:'/road/[id]',params:{id:selected.asset_id}}} style={styles.link}>Open asset and original evidence</Link>
 {selected.capture_type==='TMH9_VISUAL_DRAFT'&&!capability.data?.tmh9Amendments&&<Text>TMH 9 correction requires the workspace service update. Original drafts remain preserved.</Text>}
 {session&&canAmend(session.user.role,session.user.id,selected)&&(!['TMH19_STRUCTURE_INSPECTION','TMH9_VISUAL_DRAFT'].includes(selected.capture_type)||capability.data?.reviewSourceGuards&&(selected.capture_type!=='TMH9_VISUAL_DRAFT'||capability.data.tmh9Amendments))&&<Action label="Amend this observation" onPress={()=>setEditing(true)}/>}
 <Action label="Back to saved records" onPress={()=>setSelected(undefined)}/></Card>:remote.data?.items.map(item=><Card key={item.id} title={item.capture_type.replaceAll('_',' ')}><Text>{item.captured_at} - {item.status}</Text><Text>Asset: {item.asset_id}</Text><Action label="Open saved observation" onPress={()=>setSelected(item)}/></Card>)}
 {!selected&&remote.data&&<><Text>Loaded page {offset/25+1}. Totals are not supplied by this endpoint.</Text>{!remote.data.items.length&&<Text>No assessment records on this page.</Text>}<Action label="Previous" disabled={!offset} onPress={()=>setOffset(value=>Math.max(0,value-25))}/><Action label="Next" disabled={!remote.data.hasNext} onPress={()=>setOffset(value=>value+25)}/></>}
 </>}
 </Page>;
}
