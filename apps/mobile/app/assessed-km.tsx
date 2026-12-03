import {useCallback,useState} from 'react';
import {Link} from 'expo-router';
import {Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {Action,Card,Page,styles} from '../src/components';
import {api,useSession} from '../src/session';
import {useRemote} from '../src/use-remote';
import {WorkspaceBack} from '../src/workspace-ui';
import {assessedDistance,assessedGroups,emptyAssessedFilters,filterAssessedRows,type AssessedFilters} from '../src/assessed-km';
const km=(value:number)=>new Intl.NumberFormat('en-ZA',{maximumFractionDigits:3}).format(value)+' km';
function Choice({label,value,options,onChange}:{label:string;value:string;options:{id:string;label:string}[];onChange:(v:string)=>void}){
 const [open,setOpen]=useState(false);
 return <View style={s.filter}><Text style={s.label}>{label}</Text><Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>setOpen(!open)} style={s.select}><Text>{options.find(o=>o.id===value)?.label||'All'} ▾</Text></Pressable>{open&&<ScrollView style={{maxHeight:210}}>{options.map(option=><Pressable key={option.id} accessibilityRole="button" accessibilityState={{selected:option.id===value}} style={s.select} onPress={()=>{onChange(option.id);setOpen(false);}}><Text>{option.label}</Text></Pressable>)}</ScrollView>}</View>;
}
export default function AssessedKilometres(){
 const {session}=useSession(),token=session?.sessionToken||'';
 const load=useCallback((signal:AbortSignal)=>api.assessedKm(token,signal),[token]);
 const remote=useRemote('assessed-km',token,load);
 const [filters,setFilters]=useState({...emptyAssessedFilters}),[page,setPage]=useState(0);
 const change=(key:keyof AssessedFilters,value:string)=>{setFilters(current=>({...current,[key]:value,...(key==='municipality'?{locality:''}:{})}));setPage(0);};
 const all=remote.data?.rows||[],rows=filterAssessedRows(all,filters),totals=assessedDistance(rows);
 const options=(key:'municipality'|'locality'|'surface',source=all)=>[{id:'',label:key==='municipality'?'All municipalities':key==='locality'?'All villages/towns':'All surfaces'},...[...new Set(source.map(r=>r[key]))].sort().map(id=>({id,label:id}))];
 const assessors=[...new Map(all.map(r=>[r.assessorId,{id:r.assessorId||'__unassigned',label:r.assessor}])).values()];
 const groups=(title:string,key:Parameters<typeof assessedGroups>[1],label=(id:string)=>id)=><Card title={title}>{assessedGroups(rows,key).map(group=><View key={group.label} style={s.row}><Text style={{flex:1}}>{label(group.label)}</Text><Text style={s.value}>{km(group.km)}</Text><Text>{group.assessments} assessments</Text></View>)}{!rows.length&&<Text>No matching assessments.</Text>}</Card>;
 return <Page title="Assessed Kilometres" description="Compare team coverage, assessor activity and saved TMH 9 assessments." notice="Recorded field coverage; engineering approval is a separate process"><WorkspaceBack/><Action label={remote.loading?'Loading report...':'Refresh report'} disabled={remote.loading} onPress={remote.retry}/>
 {remote.error&&<Card title="Report unavailable"><Text accessibilityRole="alert">{remote.errorCode==='NOT_FOUND'?'The connected server does not yet provide the Assessed Kilometres report.':remote.error}</Text><Text>No coverage totals have been inferred.</Text></Card>}
 {remote.data&&<>
 <Card title="Filter report"><View style={s.filters}>
 <Choice label="Municipality" value={filters.municipality} options={options('municipality')} onChange={v=>change('municipality',v)}/>
 <Choice label="Village/town" value={filters.locality} options={options('locality',all.filter(r=>!filters.municipality||r.municipality===filters.municipality))} onChange={v=>change('locality',v)}/>
 <Choice label="Surface" value={filters.surface} options={options('surface')} onChange={v=>change('surface',v)}/>
 <Choice label="Assessor" value={filters.assessorId} options={[{id:'',label:'Whole team'},...assessors]} onChange={v=>change('assessorId',v)}/>
 {(['from','to'] as const).map(key=><View key={key} style={s.filter}><Text style={s.label}>{key==='from'?'From':'To'} (YYYY-MM-DD)</Text><TextInput accessibilityLabel={key+' date'} value={filters[key]} onChangeText={v=>change(key,v)} placeholder="YYYY-MM-DD" maxLength={10} style={styles.input}/></View>)}
 </View><Action label="Clear filters" onPress={()=>{setFilters({...emptyAssessedFilters});setPage(0);}}/></Card>
 <View style={s.filters}>{[[km(totals.km),'Distinct assessed road length'],[String(totals.roads),'Roads with recorded lengths'],[String(totals.assessments),'Saved assessments'],[String(totals.missing),'Assessments missing road lengths']].map(([value,label])=><View key={label} style={s.metric}><Text style={s.value}>{value}</Text><Text>{label}</Text></View>)}</View>
 <Text style={styles.body}>Each road contributes its registered length once within the selected group, even when assessed repeatedly. Subgroup totals can overlap. Missing lengths are excluded, not treated as measured zero.</Text>
 {groups('Monthly coverage',r=>r.day?r.day.slice(0,7):'Date not recorded')}{groups('Assessor coverage',r=>r.assessorId||'__unassigned',id=>assessors.find(a=>a.id===id)?.label||'Unassigned')}{groups('Surface coverage',r=>r.surface)}
 <Card title="Saved TMH 9 assessments">{rows.slice(page*25,(page+1)*25).map((row,index)=><View key={page*25+index} style={s.record}><Link href={{pathname:'/road/[id]',params:{id:row.roadId}}} style={styles.link}>{row.road}</Link><Text>{row.assessor} · {row.day||'Date not recorded'}</Text><Text>{row.surface} · {row.km===null?'Length not recorded':km(row.km)}</Text></View>)}{!rows.length&&<Text>No matching assessments.</Text>}<Text>{rows.length?`${page*25+1}-${Math.min((page+1)*25,rows.length)} of ${rows.length}`:'0 assessments'}</Text><View style={s.filters}><Action label="Previous" disabled={!page} onPress={()=>setPage(page-1)}/><Action label="Next" disabled={(page+1)*25>=rows.length} onPress={()=>setPage(page+1)}/></View></Card>
 </>}
 </Page>;
}
const s=StyleSheet.create({filters:{flexDirection:'row',flexWrap:'wrap',gap:12},filter:{flexGrow:1,flexBasis:220,gap:6},label:{color:'#596f79',fontSize:13},select:{padding:12,borderWidth:1,borderColor:'#dce8e9',borderRadius:8,minHeight:44,backgroundColor:'#fff'},metric:{flexGrow:1,flexBasis:220,padding:20,borderRadius:12,borderWidth:1,borderColor:'#dce8e9',backgroundColor:'#fff',gap:10},value:{color:'#096e75',fontSize:20,fontWeight:'800'},row:{flexDirection:'row',flexWrap:'wrap',gap:16,paddingVertical:12,borderBottomWidth:1,borderBottomColor:'#dce8e9',alignItems:'center'},record:{gap:6,paddingVertical:12,borderBottomWidth:1,borderBottomColor:'#dce8e9'}});
