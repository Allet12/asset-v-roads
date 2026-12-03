import {useCallback} from 'react';
import {Text,View} from 'react-native';
import {Card,styles} from './components';
import {api,useSession} from './session';
import {useRemote} from './use-remote';
import {proclamationSummary} from './dashboard-layout';
export function DashboardSurface(){
 const {session}=useSession(),token=session?.sessionToken||'';
 const load=useCallback((signal:AbortSignal)=>api.networkOverview(token,signal),[token]);
 const remote=useRemote('network-overview',token,load);
 return <Card title="Network by surface"><View style={{flexDirection:'row',flexWrap:'wrap',gap:24}}>{[['Gravel roads',remote.data?.gravel],['Paved roads',remote.data?.paved],['Full road register',remote.data?.total]].map(([label,value])=><View key={String(label)} style={{gap:8}}><Text>{label}</Text><Text style={{fontSize:24,fontWeight:'800',color:'#093b43'}}>{typeof value==='number'?new Intl.NumberFormat('en-ZA').format(value):'Loading...'}</Text></View>)}</View>{remote.error&&<Text accessibilityRole="alert" style={styles.error}>{remote.error}</Text>}<Text style={styles.body}>Verified segment counts from the full municipal GIS index. This is not a road-length calculation; official lengths require source chainage.</Text></Card>;
}
export function DashboardProclamation(){
 const {session}=useSession(),token=session?.sessionToken||'';
 const load=useCallback((signal:AbortSignal)=>api.roads(token,'',0,signal),[token]);
 const remote=useRemote('dashboard-register-page',token,load),rows=proclamationSummary(remote.data?.items||[]);
 const fmt=new Intl.NumberFormat('en-ZA',{maximumFractionDigits:3});
 return <Card title="Road proclamation status"><Text style={styles.body}>Proclaimed, un-proclaimed (private) and unverified roads.</Text>{remote.error&&<Text accessibilityRole="alert" style={styles.error}>{remote.error}</Text>}{!remote.data?<Text>Awaiting the authorised road register; no zero total is assumed.</Text>:!rows.length?<Text>Proclamation status is not available on the currently loaded page. Check approved records in RRAMS.</Text>:<><View style={{flexDirection:'row',gap:8}}>{['','Segments','Length (km)','No chainage'].map((label,index)=><Text key={index} style={{flex:index===0?2:1,fontWeight:'700'}}>{label}</Text>)}</View>{rows.map(row=><View key={row.group} style={{flexDirection:'row',gap:8}}><Text style={{flex:2}}>{row.group}</Text><Text style={{flex:1}}>{fmt.format(row.segments)}</Text><Text style={{flex:1}}>{fmt.format(row.km)}</Text><Text style={{flex:1}}>{fmt.format(row.withoutLength)}</Text></View>)}<Text style={styles.body}>Loaded register page only ({remote.data.items.filter(row=>row.capture_profile==='road-linear').length} road segments). Length from recorded chainage; segments without chainage are counted, not estimated.</Text></>}</Card>;
}
