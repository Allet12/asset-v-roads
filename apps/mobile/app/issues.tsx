import { AppAlert as Alert } from '../src/app-alert';
import { useCallback, useState } from 'react';
import { Text, TextInput } from 'react-native';
import { Link } from 'expo-router';
import { Action, Card, Page, styles } from '../src/components';
import { api, useSession } from '../src/session';
import { useRemote } from '../src/use-remote';
import { newSubmissionId } from '../src/device-actions';
import { can } from '../src/workflows';
import { LoadState, OperationNotice, RecordDetails, useOperation, WorkspaceBack } from '../src/workspace-ui';
import type { RecordData } from '../src/workspace-api';
function Issue({item,onChanged}:{item:RecordData;onChanged:()=>void}){
 const {session}=useSession();const [resolution,setResolution]=useState('');const op=useOperation();
 const allowed=!!session&&can(session.user,'exceptions.manage');
 return <Card title={String(item.type)}><Text>{String(item.asset_tag||'No asset tag')} - {String(item.severity)} - {String(item.status)}</Text><RecordDetails record={{details:item.details,resolution:item.resolution,opened:item.created_at}}/>
 {item.asset_id!=null&&<Link href={{pathname:'/road/[id]',params:{id:String(item.asset_id)}}} style={styles.link}>Open asset</Link>}
 {allowed&&item.status!=='Resolved'&&<><TextInput accessibilityLabel="Resolution" style={styles.input} placeholder="Resolution (at least 10 characters)" value={resolution} onChangeText={setResolution} editable={!op.busy&&!op.uncertain} multiline maxLength={2000}/><Action label="Resolve issue" disabled={op.busy||op.uncertain||resolution.trim().length<10} onPress={()=>Alert.alert('Resolve issue?','This records your resolution in the audit trail.',[{text:'Keep open',style:'cancel'},{text:'Resolve',onPress:()=>{void op.run(()=>api.resolveIssue(session!.sessionToken,String(item.id),resolution),'Issue resolved.',onChanged);}}])}/></>}
 <OperationNotice operation={op}/>{op.uncertain&&<Action label="Refresh server state" onPress={onChanged}/>}</Card>;
}
export default function Issues(){
 const {session,selectedRoad}=useSession();const token=session?.sessionToken||'';const [type,setType]=useState('');const [details,setDetails]=useState('');const [severity,setSeverity]=useState('Medium');const [key,setKey]=useState(newSubmissionId);const op=useOperation();
 const load=useCallback((signal:AbortSignal)=>api.issues(token,signal),[token]);const remote=useRemote('issues',token,load);
 return <Page title="Road defects & issues" description="Raise and resolve issues using the existing exception register." notice="Latest 100 issues; this is not a complete register export"><WorkspaceBack/><LoadState {...remote}/>
 {session&&can(session.user,'exceptions.write')&&<Card title="Raise issue for selected asset"><Text>{selectedRoad?selectedRoad.asset_tag+' - '+selectedRoad.name:'Choose an asset from Roads first.'}</Text><TextInput accessibilityLabel="Issue type" placeholder="Issue type" style={styles.input} value={type} onChangeText={setType} maxLength={100} editable={!op.busy&&!op.uncertain}/>{['Low','Medium','High','Critical'].map(value=><Action key={value} label={(severity===value?'Selected: ':'')+value} onPress={()=>setSeverity(value)} disabled={op.busy||op.uncertain}/>)}<TextInput accessibilityLabel="Observed issue details" placeholder="Observed issue details" value={details} onChangeText={setDetails} style={styles.input} multiline maxLength={2000} editable={!op.busy&&!op.uncertain}/><Action label="Save issue" disabled={!selectedRoad||!type.trim()||details.trim().length<10||op.busy||op.uncertain} onPress={()=>{void op.run(async()=>{await api.raiseIssue(token,{assetId:selectedRoad!.id,type:type.trim(),severity,details:{notes:details.trim(),source:'Native field workspace'},idempotencyKey:key});setKey(newSubmissionId());setType('');setDetails('');},'Issue saved.',remote.retry);}}/><OperationNotice operation={op}/>{op.uncertain&&<Text>Refresh the issue list and inspect the result before creating another issue.</Text>}</Card>}
 {remote.data?.map(item=><Issue key={String(item.id)+':'+item.status} item={item} onChanged={remote.retry}/>)}
 </Page>;
}
