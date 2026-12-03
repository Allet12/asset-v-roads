import {useCallback} from 'react';
import {Text,View} from 'react-native';
import {Link} from 'expo-router';
import {Card,Page,styles} from './components';
import {api,useSession} from './session';
import {useRemote} from './use-remote';
import {FullReports} from './full-reports';
export function ReportsLanding(){
 const {session}=useSession(),token=session?.sessionToken||'';
 const load=useCallback((signal:AbortSignal)=>api.roads(token,'',0,signal,{},100),[token]);const remote=useRemote('reports-register-page',token,load);
 const rows=remote.data?.items,road=rows?.filter(row=>row.capture_profile==='road-linear');
 return <Page title="Road Reports" description="Field records, verification status, evidence and the audit pack">
 <View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>{[['Loaded road records',rows?.length],['Paved segments',road?.filter(row=>row.domain_metadata.roadSurface==='Paved').length],['Gravel segments',road?.filter(row=>row.domain_metadata.roadSurface==='Gravel').length],['Structures',rows?.filter(row=>row.capture_profile==='civil-structure').length]].map(([label,value])=><View key={String(label)} style={{flexGrow:1,flexBasis:140,padding:16,borderWidth:1,borderColor:'#dce8e9',borderRadius:12,backgroundColor:'#fff',gap:10}}><Text>{label}</Text><Text style={{fontSize:24,fontWeight:'800',color:'#093b43'}}>{value??'Loading...'}</Text></View>)}</View>
 {remote.error&&<Text style={styles.error} accessibilityRole="alert">{remote.error}</Text>}
 <FullReports website only={['network','verification','structures','tmh9','issues']}/>
 <Card title="Supervised Data Exchange with RiskGrid RRAMS"><Text style={styles.body}>Asset V Roads owns road capture and field evidence. The separate RRAMS engineering system accepts authorised transfers subject to supervisor approval, evidence checks and receipt confirmation.</Text><Link href="/exchange" style={styles.link}>Open supervised transfer</Link></Card>
 </Page>;
}
