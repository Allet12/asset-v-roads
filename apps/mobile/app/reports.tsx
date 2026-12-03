import {ReportsLanding} from '../src/reports-landing';
import { FullReports } from '../src/full-reports';
import { Link,useLocalSearchParams,useRouter } from 'expo-router';
import { useCallback,useEffect,useState } from 'react';
import { Text } from 'react-native';
import { Action, Card, Page, styles } from '../src/components';
import { api, useSession } from '../src/session';
import { useRemote } from '../src/use-remote';
import { csvExport, type RecordData } from '../src/workspace-api';
import { shareTextFile } from '../src/device-actions';
import { LoadState, OperationNotice, RecordDetails, useOperation, WorkspaceBack } from '../src/workspace-ui';
type ReportMode='summary'|'audit'|'campaigns'|'register';
const reportMode=(value:unknown):ReportMode=>typeof value==='string'&&['summary','audit','campaigns','register'].includes(value)?value as ReportMode:'summary';
export default function Reports(){
 const params=useLocalSearchParams<{section?:string}>(),router=useRouter();
 const {session,selectedRoad}=useSession();const token=session?.sessionToken||'';const [mode,setMode]=useState<ReportMode>(()=>reportMode(params.section));const [offset,setOffset]=useState(0);const op=useOperation();
 useEffect(()=>{setMode(reportMode(params.section));setOffset(0);},[params.section]);
 const load=useCallback(async(signal:AbortSignal):Promise<RecordData[]>=>mode==='summary'?[await api.dashboard(token,signal)]:mode==='audit'?api.auditEvents(token,signal):mode==='register'?(await api.roads(token,'',offset,signal)).items.map(row=>({...row})):api.campaigns(token,signal),[token,mode,offset]);const remote=useRemote('reports:'+mode+':'+offset,token,load);
 if(!params.section||params.section==='summary')return <ReportsLanding/>;
 return <Page title={mode==='audit'?'Road Evidence Audit':'Road Reports'} description="Server operational totals, register pages, audit events and campaigns." notice="Exports contain displayed records only; register pages contain 25 assets, audit has latest 500 events"><WorkspaceBack/><FullReports only={mode==='audit'?['audit']:undefined}/><Link href="/(tabs)/rrams" style={styles.link}>Open official engineering, costing and tender reports in RRAMS</Link>
 {(['summary','register','audit','campaigns'] as const).map(value=><Action key={value} label={value} disabled={mode===value||op.busy} onPress={()=>{setMode(value);setOffset(0);router.setParams({section:value});}}/>)}<LoadState {...remote}/>
 <Action label="Verify server audit chain" disabled={op.busy||op.uncertain} onPress={()=>{void op.run(async()=>{const result=await api.auditChain(token);if(!result.valid)throw new Error('Server audit chain validation failed.');},'Server reports the audit chain is valid.');}}/>
 {remote.data&&<Action label="Export displayed records as CSV" disabled={op.busy||op.uncertain} onPress={()=>{void op.run(async()=>{const rows=mode==='summary'?remote.data!.map(row=>({entity:(row.entity as {name?:unknown})?.name,counts:row.counts,fieldProgress:row.fieldProgress,openExceptions:row.openExceptions,pendingApprovals:row.pendingApprovals})):remote.data!;const columns=mode==='audit'?['id','event_type','asset_id','actor_id','occurred_at','event_hash','prev_hash','data']:mode==='campaigns'?['id','name','status','starts_at','ends_at']:mode==='register'?['asset_tag','name','capture_profile','condition','status','verification_status','verification_confidence']:['entity','counts','fieldProgress','openExceptions','pendingApprovals'];await shareTextFile(csvExport(rows,columns),'AssetV-'+mode+'-'+new Date().toISOString().slice(0,10)+'.csv','text/csv');},'Export prepared for sharing.');}}/>}
 <OperationNotice operation={op}/>
 {selectedRoad&&<Text>Selected-asset evidence PDFs remain available under the asset's Generate evidence pack action.</Text>}
 {mode==='register'&&<><Text>Register page {offset/25+1}</Text><Action label="Previous register page" disabled={!offset} onPress={()=>setOffset(value=>Math.max(0,value-25))}/><Action label="Next register page" disabled={remote.data?.length!==25} onPress={()=>setOffset(value=>value+25)}/></>}
 {remote.data?.map((item,index)=><Card key={String(item.id||index)} title={mode==='audit'?String(item.event_type):mode==='campaigns'?String(item.name):mode==='register'?String(item.asset_tag):'Workspace totals'}><RecordDetails record={mode==='summary'?{counts:item.counts,fieldProgress:item.fieldProgress,openExceptions:item.openExceptions,pendingApprovals:item.pendingApprovals}:mode==='register'?{assetTag:item.asset_tag,name:item.name,profile:item.capture_profile,condition:item.condition,status:item.status,verification:item.verification_status}:item}/></Card>)}
 </Page>;
}
