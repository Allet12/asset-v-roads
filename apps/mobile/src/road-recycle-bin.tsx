import {useCallback,useEffect,useRef,useState} from 'react';
import {Modal,ScrollView,Text,TextInput,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Action,Card,styles} from './components';
import {api,useSession} from './session';
import {useRemote} from './use-remote';
import {ApiError,errorMessage} from './api';
import type {RecordData} from './workspace-api';
import {AppAlert} from './app-alert';
export function RoadRecycleBin({visible,onClose,onChanged}:{visible:boolean;onClose:()=>void;onChanged:()=>void}){
 const {session,preview}=useSession(),token=session?.sessionToken||'';
 const [offset,setOffset]=useState(0),[selected,setSelected]=useState<RecordData|null>(null),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[uncertain,setUncertain]=useState(false),[message,setMessage]=useState('');const locked=useRef(false);
 useEffect(()=>{if(visible){setOffset(0);setSelected(null);setReason('');setMessage('');setUncertain(false);}},[visible,token]);
 const load=useCallback((signal:AbortSignal)=>api.roadDisposals(token,offset,signal),[token,offset]);const remote=useRemote('road-disposals:'+offset,visible?token:'',load);
 const refresh=()=>{setSelected(null);setUncertain(false);remote.retry();onChanged();};
 async function restore(){if(!selected||!remote.data?.canRestore||preview||reason.trim().length<8||locked.current||uncertain)return;locked.current=true;setBusy(true);setMessage('Restoring '+String(selected.asset_tag)+'\u2026');try{await api.restoreDisposedRoad(token,String(selected.id),reason.trim());setSelected(null);setReason('');refresh();setMessage(String(selected.asset_tag)+' restored. Its recorded map geometry is available again.');}catch(error){const unknown=error instanceof ApiError&&(error.status===0||error.status>=500);setUncertain(unknown);setMessage(errorMessage(error)+(unknown?' Refresh and inspect the disposal record before retrying.':''));}finally{locked.current=false;setBusy(false);}}
 const items=remote.data?.items||[];
 return <Modal visible={visible} onRequestClose={()=>{if(!busy)onClose();}} animationType="slide" presentationStyle="pageSheet"><SafeAreaView style={{flex:1,backgroundColor:'#f7fafb'}}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><Text style={styles.eyebrow}>ROAD ASSET GOVERNANCE</Text><Text style={styles.title}>Road recycle bin</Text><Text style={styles.body}>Proposed and approved disposals are removed from the active register and road map. Their GPS tracks, history and evidence remain recoverable.</Text><Action label="Close recycle bin" disabled={busy} onPress={onClose}/>
 {remote.loading&&<Text>Loading authorised disposal records\u2026</Text>}{!!remote.error&&<Text accessibilityRole="alert">Could not load recycle bin. Existing records have not been changed.</Text>}{!!message&&<Text accessibilityRole="status">{message}</Text>}
 <Action label="Refresh" disabled={busy} onPress={refresh}/>
 {remote.data&&!items.length&&<Text>{offset?'No more disposed roads on this page.':'The recycle bin contains no proposed or disposed roads.'}</Text>}
 {items.map(item=>{const meta=(item.domain_metadata||{}) as RecordData,disposal=(item.disposal||{}) as RecordData;return <Card key={String(item.id)} title={String(item.asset_tag||'Unknown road')}><Text>{String(item.name||'Unnamed')}</Text><Text>{String(meta.village||meta.township||meta.location||'\u2014')} · {String(meta.municipality||'')}</Text><Text>{item.status==='Disposed'?'Disposed · approved':'Pending approval'}</Text><Text>{String(disposal.reason||'Reason not recorded')}</Text>{item.status==='Disposed'&&remote.data?.canRestore&&!preview?<Action label="Restore road" disabled={busy||uncertain} onPress={()=>{setSelected(item);setReason('');}}/>:<Text>{item.status==='DisposalPending'?'Awaiting an independent decision in Approvals':'Read-only disposal record'}</Text>}</Card>;})}
 {selected&&<Card title="Restore road"><TextInput accessibilityLabel="Restoration reason" placeholder="Restoration reason" value={reason} onChangeText={setReason} maxLength={2000} editable={!busy&&!uncertain} style={styles.input}/><Text>A restoration reason of at least eight characters is required.</Text><Action label="Restore road" disabled={busy||uncertain||reason.trim().length<8} onPress={()=>AppAlert.alert('Restore road?','Restore '+String(selected.asset_tag)+' to the active register and road map? The disposal audit history will be retained.',[{text:'Cancel',style:'cancel'},{text:'Restore road',onPress:()=>{void restore();}}])}/></Card>}
 <View style={{flexDirection:'row',flexWrap:'wrap',gap:10}}><Action variant="secondary" label="Previous" disabled={busy||remote.loading||offset===0} onPress={()=>setOffset(value=>Math.max(0,value-50))}/><Text>{remote.data?.total??'\u2014'} road record(s)</Text><Action variant="secondary" label="Next" disabled={busy||remote.loading||!remote.data||offset+50>=remote.data.total} onPress={()=>setOffset(value=>value+50)}/></View>
 </ScrollView></SafeAreaView></Modal>;
}
