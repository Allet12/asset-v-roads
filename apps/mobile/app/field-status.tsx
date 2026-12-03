import {useCallback} from 'react';
import {Link} from 'expo-router';
import {Text,View} from 'react-native';
import {Action,Card,Page,styles} from '../src/components';
import {useSession} from '../src/session';
import {useNotebook} from '../src/notebook';
import {useRemote} from '../src/use-remote';
import {useBrowserNotebookVersion} from '../src/use-browser-notebook-version';
import {readPrivateRecords} from '../src/evidence-vault';
import {automaticOfflineReady} from '../src/automatic-offline';
import {fieldWorkStatus} from '../src/field-work-status';
import {readSavedAssetStatus} from '../src/saved-asset-status';
export default function FieldStatus(){
 const {session}=useSession(),{owner}=useNotebook(),revision=useBrowserNotebookVersion();
 const ready=!!owner&&automaticOfflineReady(owner);
 const load=useCallback(async(signal:AbortSignal)=>{if(!owner)throw Error('Notebook unavailable');const [rows,assets]=await Promise.all([readPrivateRecords(owner),readSavedAssetStatus(owner).catch(()=>null)]);if(signal.aborted)throw Error('Read cancelled');return {...fieldWorkStatus(rows),assets};},[owner]);
 const result=useRemote('field-status:'+owner?.userId+':'+owner?.entityId+':'+revision,ready?session?.sessionToken||'':'',load);
 return <Page title="Assessment status" description="Encrypted field work retained on this device." notice="A confirmed receipt is separate from engineering approval">
 <Action variant="secondary" label="Refresh status" onPress={result.retry}/>
 {!ready&&<Card title="Local notebook not ready"><Text>The encrypted notebook is locked or still loading. This does not mean saved work was deleted.</Text><Link href="/offline" style={styles.link}>Open offline settings and recovery</Link></Card>}
 {result.loading&&<Text>Reading encrypted local work...</Text>}{result.error&&<Text accessibilityRole="alert" style={styles.error}>{result.error}</Text>}
 {result.data&&<><View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>{[
  ['Saved local drafts',result.data.drafts],['Waiting to sync',result.data.waiting],['Receipts confirmed',result.data.received],['Needs review',result.data.needsReview],['Saved roads / structures',result.data.assets?result.data.assets.roads+result.data.assets.structures:'Unavailable']
 ].map(([label,value])=><View key={String(label)} style={{flexBasis:220,flexGrow:1,borderWidth:1,borderColor:'#dce8e9',borderRadius:14,padding:20,gap:10,backgroundColor:'#fff'}}><Text style={{fontSize:28,fontWeight:'800',color:'#096e75'}}>{value}</Text><Text>{label}</Text></View>)}</View>
 {!!result.data.unreadable&&<Text accessibilityRole="alert">{result.data.unreadable} retained record(s) could not be read. They were not deleted or counted as confirmed receipts.</Text>}
 {!!result.data.assets?.unreadable&&<Text accessibilityRole="alert">Some saved asset records could not be read. Their ciphertext was retained; the displayed count includes readable records only.</Text>}
 <Text>Drafts stay local until explicitly queued. Queued work can sync after reconnection and account verification. Conflicting or uncertain records are retained for review. These counts cover this device, not the whole team.</Text></>}
 <Link href="/local-notebook" style={styles.link}>Open saved roads and drafts</Link><Link href="/assessments" style={styles.link}>Open server assessment history</Link>
 </Page>;
}
