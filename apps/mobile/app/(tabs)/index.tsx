import {normaliseDashboard} from '../../src/dashboard-layout';
import {DashboardSurface,DashboardProclamation} from '../../src/dashboard-summaries';
import {AssessorProgressPanel} from '../../src/assessor-progress-panel';
import {useCallback} from 'react';
import {Text,View,StyleSheet} from 'react-native';
import {Link} from 'expo-router';
import {Card,Page,styles} from '../../src/components';
import {api,useSession} from '../../src/session';
import {useRemote} from '../../src/use-remote';
import {NetworkLengthHeadlines} from '../../src/network-length-headlines';
import {RoadNetworkPanel} from '../../src/network-map';
const number=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)?new Intl.NumberFormat('en-US').format(value):'Loading...';
export default function Home(){
 const {session,notice}=useSession(),token=session?.sessionToken||'';
 const load=useCallback((signal:AbortSignal)=>api.dashboard(token,signal),[token]),remote=useRemote('dashboard',token,load);
 const preferencesLoad=useCallback((signal:AbortSignal)=>api.preferences(token,signal),[token]),preferences=useRemote('dashboard-preferences',token,preferencesLoad);
 const layout=normaliseDashboard(preferences.data?.dashboard);
 const counts=(remote.data?.counts||{}) as Record<string,unknown>;
 const recentLoad=useCallback((signal:AbortSignal)=>api.issues(token,signal),[token]),recent=useRemote('issues',remote.data?token:'',recentLoad);
 const widgets:Record<string,React.ReactNode>={overview:<NetworkLengthHeadlines/>,map:<RoadNetworkPanel/>,'assessor-progress':<AssessorProgressPanel/>,surface:<DashboardSurface/>,proclamation:<DashboardProclamation/>,stats:<View style={s.stats}>{[['Road segments & structures',counts.assets],['Verified road records',counts.verified],['Pending review',remote.data?.pendingApprovals],['Open road issues',remote.data?.openExceptions]].map(([label,value])=><View key={String(label)} style={s.stat}><Text style={s.value}>{number(value)}</Text><Text style={s.label}>{String(label)}</Text></View>)}</View>,activity:<Card title="Recent operational activity">{recent.loading&&<Text>Loading...</Text>}{recent.error&&<Text accessibilityRole="alert" style={styles.error}>{recent.error}</Text>}{recent.data?.length===0&&<Text>No recent road issues on this current page.</Text>}{recent.data?.slice(0,5).map((item,index)=><View key={String(item.id||index)} style={{paddingVertical:10,borderBottomWidth:1,borderBottomColor:'#dce8e9',gap:4}}><Text style={{fontWeight:'700'}}>{String(item.type||'Road issue')}</Text><Text>{String(item.asset_tag||item.asset_name||'Unlinked road')}</Text><Text>{String(item.severity||item.risk||'Review')}</Text></View>)}<Link href="/issues" style={s.secondary}>Open road issues</Link></Card>,quick:<Card title="Quick Actions"><View style={s.actions}>{[['/register-asset','Register road'],['/capture','New assessment'],['/network-map','Open GIS'],['/reports','Generate reports']].map(([href,label])=><Link key={href} href={href as '/reports'} style={s.secondary}>{label}</Link>)}</View></Card>};
 return <Page title="Road Operations" description="Command centre for rural road asset management">
 <View style={s.actions}><Link href="/register-asset" style={s.primary}>Register road</Link><Link href="/network-map" style={s.secondary}>Open GIS</Link><Link href="/preferences" style={s.secondary}>Customise dashboard</Link></View>
 {!!notice&&<Text accessibilityRole="alert">{notice}</Text>}
 {layout.filter(row=>row.visible).map(row=><View key={row.id} testID={'dashboard-widget-'+row.id}>{widgets[row.id]}</View>)}
 {!!remote.error&&<Text accessibilityRole="alert" style={styles.error}>{remote.error}</Text>}
 </Page>;
}
const s=StyleSheet.create({actions:{flexDirection:'row',flexWrap:'wrap',gap:8},primary:{color:'#fff',backgroundColor:'#009d98',borderRadius:8,paddingHorizontal:14,paddingVertical:10,fontWeight:'700',fontSize:13},secondary:{color:'#13515a',borderWidth:1,borderColor:'#d4eeeb',backgroundColor:'#fff',borderRadius:8,paddingHorizontal:14,paddingVertical:10,fontWeight:'600',fontSize:13},stats:{flexDirection:'row',flexWrap:'wrap',gap:8},stat:{flexGrow:1,flexBasis:130,borderWidth:1,borderColor:'#dce8e9',borderRadius:10,padding:12,backgroundColor:'#fff'},value:{fontSize:22,fontWeight:'800',color:'#093b43'},label:{fontSize:12,color:'#617b93',marginTop:4}});
