import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View,useWindowDimensions } from 'react-native';
import { Action, styles } from './components';
import { api, useSession } from './session';
import { useRemote } from './use-remote';
import { lengthLabel, orderedSubcategories, type LengthTotal, type SurfaceLength } from './network-length-summary';
import { websiteTheme as t } from './website-theme';

function SurfaceRows({surface}:{surface:SurfaceLength}){
 return <View style={ui.rows}>{orderedSubcategories(surface).map(sub=><View key={sub.name} style={ui.row}>
  <Text style={ui.rowLabel}>{sub.name}</Text><Text style={ui.rowValue}>{lengthLabel(sub)}</Text>
 </View>)}</View>;
}
function NetworkRows({surfaces}:{surfaces:SurfaceLength[]}){
 const [open,setOpen]=useState<string|null>(null);
 return <View>{['Gravel','Paved','Other'].map(name=>{
  const surface=surfaces.find(row=>row.surface===name)!;if(name==='Other'&&!surface.roadCount)return null;
  const expanded=open===name;
  return <View key={name}><Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>setOpen(expanded?null:name)} style={ui.row}>
   <Text style={ui.rowLabel}>{name==='Other'?'Other / unclassified':name==='Gravel'?'Unpaved':name} {expanded?'▴':'▾'}</Text><Text style={ui.rowValue}>{lengthLabel(surface)}</Text>
  </Pressable>{expanded&&<SurfaceRows surface={surface}/>}</View>;
 })}</View>;
}
function LengthCard({title,value,children,id,status}:{title:string;value?:LengthTotal;children?:React.ReactNode;id:string;status:'loading'|'error'|'ready'}){
 const [expanded,setExpanded]=useState(false);const {width}=useWindowDimensions();
 return <View style={ui.card}><Pressable testID={'network-length-'+id} accessibilityRole="button" accessibilityState={{expanded,disabled:!value}} disabled={!value} onPress={()=>setExpanded(state=>!state)} style={ui.heading}>
  <View style={{flexDirection:'row',gap:4,minHeight:23,alignItems:'flex-start'}}><Text style={[ui.title,{flex:1,fontSize:width<600?9:12}]} numberOfLines={2}>{title}</Text><Text style={ui.chevron}>{expanded?'\u25b4':'\u25be'}</Text></View><Text style={[ui.km,{fontSize:width<600?Math.min(18,Math.max(14,width*.04)):25}]}>{value?lengthLabel(value):status==='loading'?'Loading...':status==='error'?'Unavailable':'\u2014 km'}</Text>{value&&value.roadCount>0&&value.roadCount===value.withoutLength&&<Text style={ui.note}>No valid recorded length</Text>}
 </Pressable>{expanded&&<View style={ui.details}>{children}</View>}</View>;
}
export function NetworkLengthHeadlines(){
 const {session}=useSession(),token=session?.sessionToken||'';
 const load=useCallback((signal:AbortSignal)=>api.networkLengthSummary(token,signal),[token]);
 const remote=useRemote('network-length-summary',token,load),data=remote.data;
 const paved=data?.surfaces.find(row=>row.surface==='Paved'),gravel=data?.surfaces.find(row=>row.surface==='Gravel');
 const status=remote.loading?'loading':remote.error?'error':'ready';
 return <View style={ui.section}>
  <View style={ui.cards}>
   <LengthCard status={status} id="total" title="Recorded road network" value={data?{km:data.totalKm,roadCount:data.roadCount,withoutLength:data.withoutLength}:undefined}>{data&&<NetworkRows surfaces={data.surfaces}/>}</LengthCard>
   <LengthCard status={status} id="gravel" title="Unpaved roads" value={gravel}>{gravel&&<SurfaceRows surface={gravel}/>}</LengthCard>
   <LengthCard status={status} id="paved" title="Paved roads" value={paved}>{paved&&<SurfaceRows surface={paved}/>}</LengthCard>
  </View>
  {remote.loading&&<Text accessibilityLiveRegion="polite" style={styles.body}>Loading recorded road lengths…</Text>}
  {remote.error&&<View style={{gap:8}}><Text accessibilityRole="alert" style={styles.error}>Recorded road lengths are currently unavailable.</Text>{__DEV__&&<Text selectable style={ui.note}>Request status: {remote.errorStatus?'HTTP '+remote.errorStatus:remote.errorCode==='INVALID_RESPONSE'?'response validation failed':'no HTTP response'} · {remote.errorCode||'UNKNOWN'}</Text>}<Action variant="secondary" label="Retry road lengths" onPress={remote.retry}/></View>}
  {data&&<Text style={ui.note}>{data.withoutLength?'Some roads have no valid recorded length and are excluded from the kilometre totals. ':''}Select a headline to show its surface breakdown in kilometres.</Text>}
 </View>;
}
const ui=StyleSheet.create({section:{gap:10},cards:{flexDirection:'row',flexWrap:'wrap',alignItems:'stretch',gap:8},card:{flexGrow:1,flexShrink:1,flexBasis:100,backgroundColor:'#fff',borderWidth:1,borderColor:'#dce8e9',borderRadius:14,overflow:'hidden'},heading:{padding:8,minHeight:66,flexDirection:'column',alignItems:'stretch',gap:6},title:{fontSize:12,color:t.muted,fontWeight:'600'},km:{fontSize:25,color:t.ink,fontWeight:'800',letterSpacing:-.7},chevron:{color:'#008c8d',fontSize:20},details:{paddingHorizontal:18,paddingBottom:12,borderTopWidth:1,borderTopColor:'#e3edef'},rows:{paddingLeft:10},row:{flexDirection:'row',alignItems:'center',gap:12,minHeight:44,paddingVertical:10,borderBottomWidth:1,borderBottomColor:'#edf5f3'},rowLabel:{flex:1,color:'#355866',fontSize:13},rowValue:{color:'#10383e',fontSize:13,fontWeight:'700'},note:{fontSize:12,color:t.muted,lineHeight:19}});
