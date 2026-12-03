import { useCallback,useEffect, useState } from 'react';
import { Link,useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Action, Card, Page, styles } from '../../src/components';
import { errorMessage, PAGE_SIZE, validateSearch } from '../../src/api';
import { api, useSession } from '../../src/session';
import { useRemote } from '../../src/use-remote';
import {roadInventoryFacts} from '../../src/road-inventory-facts';

export default function Roads({inventory=false}:{inventory?:boolean}={}) {
  const {width}=useWindowDimensions();const params=useLocalSearchParams<{q?:string}>();let initialQuery='';try{initialQuery=validateSearch(typeof params.q==='string'?params.q:'');}catch{};
  const { session, selectRoad } = useSession();
  const token = session?.sessionToken || '';
  const [input, setInput] = useState(initialQuery);
  const [filter, setFilter] = useState({ query: initialQuery, offset: 0 });
  const [profile,setProfile]=useState('');const [municipality,setMunicipality]=useState('');const [ward,setWard]=useState('');const [surface,setSurface]=useState('');
  const [activeFilters,setActiveFilters]=useState({profile:'',municipality:'',ward:'',surface:''});
  const [validation, setValidation] = useState('');
  const [showFilters,setShowFilters]=useState(false);
  useEffect(()=>{if(typeof params.q!=='string')return;try{const query=validateSearch(params.q);setInput(query);setFilter({query,offset:0});setValidation('');}catch(error){setValidation(errorMessage(error));}},[params.q]);
  const load = useCallback((signal: AbortSignal) => api.roads(token, filter.query, filter.offset, signal, activeFilters), [token, filter, activeFilters]);
  const { data, error, loading, retry } = useRemote(JSON.stringify([token, filter, activeFilters]), token, load);
  function search() {
    try {
      const query = validateSearch(input);
      setValidation('');
      setActiveFilters({profile,municipality:municipality.trim(),ward:ward.trim(),surface});
      if (query === filter.query && filter.offset === 0) retry();
      else setFilter({ query, offset: 0 });
    } catch (cause) { setValidation(errorMessage(cause)); }
  }
  return <Page title={inventory?'Inventory':'Roads & Structures'} description="Search the authorised register by road ID or name." notice="Live register · Role-based register access">
    <View style={register.toolbar}>
    <TextInput accessibilityLabel="Search roads by ID or name" placeholder="Search road ID or name" placeholderTextColor="#667d74" value={input} onChangeText={setInput} style={styles.input} autoCorrect={false} maxLength={80} returnKeyType="search" onSubmitEditing={search} />
<View style={{flexDirection:'row',flexWrap:'wrap',gap:16}}><Link href="/scan" style={styles.link}>Scan QR or barcode</Link><Link href="/register-asset" style={styles.link}>Register a road or structure</Link></View>
    <Pressable accessibilityRole="button" accessibilityState={{expanded:showFilters}} onPress={()=>setShowFilters(value=>!value)} style={register.filterToggle}><Text style={register.segmentText}>{showFilters?'Hide filters':'Filter road records'} {showFilters?'−':'+'}</Text></Pressable>
    {showFilters&&<>
    <TextInput accessibilityLabel="Municipality filter" placeholder="Municipality (optional)" value={municipality} onChangeText={setMunicipality} style={styles.input} maxLength={80}/><TextInput accessibilityLabel="Ward filter" placeholder="Ward (optional)" value={ward} onChangeText={setWard} style={styles.input} maxLength={80}/>
    <View accessibilityLabel="Record type" style={register.segments}>{['','road-linear','civil-structure'].map(value=><Pressable accessibilityRole="button" accessibilityState={{selected:profile===value}} key={value} style={[register.segment,profile===value&&register.selected]} onPress={()=>setProfile(value)}><Text style={profile===value?register.selectedText:register.segmentText}>{value==='road-linear'?'Roads':value==='civil-structure'?'Structures':'All records'}</Text></Pressable>)}</View>
    <View accessibilityLabel="Road surface" style={register.segments}>{['','Paved','Gravel'].map(value=><Pressable accessibilityRole="button" accessibilityState={{selected:surface===value}} key={value} style={[register.segment,surface===value&&register.selected]} onPress={()=>setSurface(value)}><Text style={surface===value?register.selectedText:register.segmentText}>{value==='Gravel'?'Unpaved':value||'All surfaces'}</Text></Pressable>)}</View>
    </>}
    <Action label="Search register" onPress={search} />
    </View>
    {!!validation && <Text accessibilityRole="alert" style={styles.error}>{validation}</Text>}
    {loading && <ActivityIndicator accessibilityLabel="Loading roads" />}
    {!!error && <Card title="Could not load the register"><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Action label="Try again" onPress={retry} /></Card>}
    {data && <>
      <Text accessibilityLiveRegion="polite" style={styles.body}>{data.total === 0 ? 'No matching records' : `${data.offset + 1}–${data.offset + data.items.length} of ${data.total} records`}</Text>
      {width<750?<View style={{gap:12}}>{data.items.map(road=>{const facts=roadInventoryFacts(road);return <Card key={road.id}><Link href={{pathname:'/road/[id]',params:{id:road.id,section:'map'}}} onPress={()=>selectRoad(road)} accessibilityLabel={'View map for '+road.name} style={[styles.link,{fontSize:18,fontWeight:'700',paddingVertical:8}]}>{road.name}</Link><Text style={register.reference}>{road.asset_tag}</Text><Text>{road.capture_profile==='civil-structure'?'Structure':'Road'} · {road.verification_status||'Not recorded'}</Text>{road.capture_profile==='road-linear'&&<View style={{gap:8}}><Text>Road length: {facts.length}</Text><Text>Condition: {facts.condition}</Text><Text>Surface type: {facts.surface}{facts.subtype?' · '+facts.subtype:''}</Text></View>}<Link href={{pathname:'/road/[id]',params:{id:road.id}}} onPress={()=>selectRoad(road)} style={styles.link}>Open Asset360</Link></Card>;})}</View>:<ScrollView horizontal style={register.tableFrame}><View style={register.table}>
        <View style={register.heading}>{['Road reference','Road / structure','Record type','Verification','Action'].map((label,index)=><Text key={label} style={[register.cell,register.headingText,index===1&&register.nameCell]}>{label}</Text>)}</View>
        {data.items.map(road=><View key={road.id} style={register.row}>
          <Text selectable style={[register.cell,register.reference]}>{road.asset_tag}</Text>
          <View style={[register.cell,register.nameCell]}><Link href={{pathname:'/road/[id]',params:{id:road.id,section:'map'}}} onPress={()=>selectRoad(road)} accessibilityLabel={'View map for '+road.name} style={[styles.link,{paddingVertical:8}]}>{road.name}</Link>{road.capture_profile==='road-linear'&&<Text style={{fontSize:12,color:'#596f79',marginTop:8}}>{roadInventoryFacts(road).length} · {roadInventoryFacts(road).condition} · {roadInventoryFacts(road).surface}</Text>}</View>
          <Text style={register.cell}>{road.capture_profile==='road-linear'?'Road':'Structure'}</Text>
          <View style={register.cell}><Text style={register.badge}>{road.verification_status||'Not recorded'}</Text></View>
          <Link href={{pathname:'/road/[id]',params:{id:road.id}}} onPress={()=>selectRoad(road)} style={[register.cell,register.open]} accessibilityLabel={`View Asset360 for ${road.asset_tag}`}>Open Asset360 →</Link>
        </View>)}
      </View></ScrollView>}
      {data.items.length === 0 && <Text style={styles.body}>{data.total > 0 ? 'This page is empty. Return to the previous page or search again.' : 'Try another road ID or name, or clear the search and search again.'}</Text>}
      <Action label="Previous page" disabled={filter.offset === 0} onPress={() => setFilter({ ...filter, offset: Math.max(0, filter.offset - PAGE_SIZE) })} />
      <Action label="Next page" disabled={filter.offset + PAGE_SIZE >= data.total} onPress={() => setFilter({ ...filter, offset: filter.offset + PAGE_SIZE })} />
    </>}
  </Page>;
}
const register=StyleSheet.create({filterToggle:{paddingVertical:12,borderTopWidth:1,borderTopColor:'#dce8e9',minHeight:44,justifyContent:'center'},toolbar:{backgroundColor:'#fff',padding:19,gap:12,borderWidth:1,borderColor:'#e2e9f0',borderRadius:12},segments:{flexDirection:'row',flexWrap:'wrap',gap:8},segment:{borderWidth:1,borderColor:'#d6e4ed',backgroundColor:'#fff',paddingHorizontal:14,paddingVertical:10,borderRadius:8,minHeight:42,justifyContent:'center'},selected:{backgroundColor:'#0694a7',borderColor:'#038caa'},segmentText:{fontSize:13,color:'#254461',fontWeight:'600'},selectedText:{fontSize:13,color:'#fff',fontWeight:'700'},tableFrame:{borderWidth:1,borderColor:'#e2e9f0',borderRadius:12,backgroundColor:'#fff'},table:{minWidth:900,flexGrow:1},heading:{flexDirection:'row',backgroundColor:'#eef5f9',borderBottomWidth:1,borderBottomColor:'#e2e9f0'},row:{flexDirection:'row',alignItems:'center',borderBottomWidth:1,borderBottomColor:'#edf1f5',minHeight:64},cell:{width:160,padding:14,fontSize:13,color:'#254461'},nameCell:{width:260},headingText:{fontSize:11,fontWeight:'800',color:'#617b93'},reference:{fontWeight:'700',color:'#102a46'},badge:{color:'#087e87',backgroundColor:'#e8f7f7',padding:6,borderRadius:6,fontSize:11,fontWeight:'700',alignSelf:'flex-start'},open:{color:'#058d9d',fontWeight:'700'}});
