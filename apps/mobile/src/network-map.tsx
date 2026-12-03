import {CachedRoadDetails} from './cached-road-details';
import type {OfflineMapSource} from './offline-road-reader';
import {OfflineRoadTools} from './offline-road-tools';
import {SameAsPreviousAction} from './same-as-previous-action';
import type {RecordData} from './workspace-api';
import {roadInventoryFacts} from './road-inventory-facts';
﻿import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Text} from 'react-native';
import MapView,{Marker,Polyline,type Region} from 'react-native-maps';
import {useRouter} from 'expo-router';
import {Action,Card,Page,styles} from './components';
import {api,useSession} from './session';
import {useRemote} from './use-remote';
import {ApiError,errorMessage} from './api';
import {WorkspaceBack} from './workspace-ui';
import type {Bounds,SpatialPage,NetworkOverview} from './spatial-api';
import {appendMapPage} from './network-map-model';
import {purposeRoads,type MapPurpose} from './map-purpose';
import {municipalityLines} from './map-boundaries';
import {NetworkMapLegend} from './network-map-legend';
import {NetworkProgressMetrics} from './network-progress-metrics';
import {NetworkMapControls} from './network-map-controls';
const boundsOf=(r:Region):Bounds=>({west:Math.max(-180,r.longitude-r.longitudeDelta/2),east:Math.min(180,r.longitude+r.longitudeDelta/2),south:Math.max(-90,r.latitude-r.latitudeDelta/2),north:Math.min(90,r.latitude+r.latitudeDelta/2)});
function LiveMap({overview,purpose='condition',source}:{overview?:NetworkOverview;purpose?:MapPurpose;source?:OfflineMapSource}){
 const {session,expire}=useSession(),router=useRouter(),map=useRef<MapView>(null);
 const initial=useMemo<Region>(()=>{const b=overview?.bounds;return b?{latitude:(b.south+b.north)/2,longitude:(b.west+b.east)/2,latitudeDelta:Math.max(.02,(b.north-b.south)*1.2),longitudeDelta:Math.max(.02,(b.east-b.west)*1.2)}:{latitude:-23.9,longitude:29.5,latitudeDelta:.8,longitudeDelta:1};},[overview?.bounds]);
 const [selected,setSelected]=useState<RecordData>(),[inspect,setInspect]=useState(false);
 const [region,setRegion]=useState(initial),[page,setPage]=useState<SpatialPage>(),[lastRegion,setLastRegion]=useState(initial),[satellite,setSatellite]=useState(false),[surface,setSurface]=useState('all'),[progress,setProgress]=useState('all'),[borders,setBorders]=useState(true),[trail,setTrail]=useState(true),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const sequence=useRef(0),pending=useRef<AbortController|null>(null),initialised=useRef(false);
 const requestedRegion=useRef<Region|null>(null);
 useEffect(()=>()=>{sequence.current++;pending.current?.abort();},[]);
 async function load(next:Region,cursor:SpatialPage['nextCursor']=null){
  requestedRegion.current=next;
  if(!session&&!source)return;pending.current?.abort();const controller=new AbortController();pending.current=controller;const version=++sequence.current;setBusy(true);setMessage('');
  try{const zoom=Math.min(22,Math.max(0,Math.round(Math.log2(360/Math.max(next.longitudeDelta,.00001)))));const result=await (source?source.viewport(boundsOf(next),zoom,cursor,controller.signal):api.networkViewport(session!.sessionToken,boundsOf(next),zoom,cursor,controller.signal,{trail:purpose==='progress'}));if(controller.signal.aborted||version!==sequence.current)return;setLastRegion(next);setPage(current=>cursor?appendMapPage(current,result):result);}
  catch(error){if(controller.signal.aborted||version!==sequence.current)return;if(error instanceof ApiError&&error.status===401&&session)expire(session.sessionToken);setMessage(errorMessage(error));}
  finally{if(version===sequence.current)setBusy(false);}
 }
 useEffect(()=>{if(overview&&!initialised.current){initialised.current=true;setRegion(initial);map.current?.animateToRegion(initial,300);void load(initial);}},[overview]);
 useEffect(()=>{const prior=requestedRegion.current;if(!initialised.current||prior&&Object.keys(region).every(key=>Math.abs(region[key as keyof Region]-prior[key as keyof Region])<.00001))return;const timer=setTimeout(()=>void load(region),500);return ()=>clearTimeout(timer);},[region]);
 const scene=useMemo(()=>purposeRoads(page?.features||[],purpose,surface,'all',progress,purpose==='progress'&&trail),[page?.features,purpose,surface,progress,trail]);
 const outlines=useMemo(()=>borders?municipalityLines():[],[borders]);
 const clusters=page?.mode==='clusters'?page.clusters:page?[]:overview?.cells||[];
 const reset=()=>{setRegion(initial);map.current?.animateToRegion(initial,300);void load(initial);};
 return <Card compact title={purpose==='progress'?'Road Network Map':'Road GIS & Mapping'}>
 <NetworkMapControls progressMap={purpose==='progress'} surface={surface} onSurface={setSurface} borders={borders} onBorders={()=>setBorders(value=>!value)} progress={progress} onProgress={setProgress} trail={trail} onTrail={()=>setTrail(value=>!value)} busy={busy} refresh={()=>void load(region)} satellite={satellite} onSatellite={()=>setSatellite(value=>!value)} reset={reset} mapReady={!source}/>
 <MapView ref={map} style={{height:480,width:'100%'}} initialRegion={initial} rotateEnabled pitchEnabled scrollEnabled zoomEnabled mapType={source?'none':satellite?'satellite':'standard'} onRegionChangeComplete={setRegion}>
 {outlines.map(line=><Polyline key={line.key} coordinates={line.coordinates} strokeWidth={2} strokeColor="#A855F7"/>)}
 {clusters.map((cluster,index)=><Marker key={'cluster:'+index} coordinate={{latitude:cluster.lat,longitude:cluster.lng}} title={String(cluster.count)} onPress={()=>{const next={latitude:cluster.lat,longitude:cluster.lng,latitudeDelta:Math.max(.005,region.latitudeDelta/4),longitudeDelta:Math.max(.005,region.longitudeDelta/4)};setRegion(next);map.current?.animateToRegion(next,300);void load(next);}}/>)}
 {scene.lines.flatMap(({feature,coordinates,key,style})=>[<Polyline key={key+':outer'} coordinates={coordinates} strokeWidth={9} strokeColor={style.outer}/>,<Polyline key={key+':inner'} coordinates={coordinates} strokeWidth={4} strokeColor={style.inner} tappable onPress={()=>setSelected(feature)}/>])}
 </MapView>
 {!!message&&<Text accessibilityRole="alert" style={styles.error}>{message}</Text>}
 {page?.nextCursor&&<Action label="Load more" disabled={busy||page.features.length>=600} onPress={()=>void load(lastRegion,page.nextCursor)}/>}
 {purpose==='progress'&&<NetworkProgressMetrics features={page?.features||[]}/>}
 {selected&&<Card title={String(selected.name||selected.asset_tag||'Selected road')}><Text>{String(selected.asset_tag||'')}</Text><Text>{roadInventoryFacts(selected).length}</Text><Action variant="secondary" label="Inspect road" onPress={()=>source?setInspect(true):router.push({pathname:'/road/[id]',params:{id:String(selected.id)}})}/>{purpose==='progress'&&<SameAsPreviousAction key={String(selected.id)} assetId={String(selected.id)}/>}<Action variant="secondary" label="Close selected road" onPress={()=>setSelected(undefined)}/></Card>}
 {source&&inspect&&selected&&<CachedRoadDetails feature={selected} onClose={()=>setInspect(false)}/>}
 <NetworkMapLegend purpose={purpose}/>
 </Card>;
}
export function RoadNetworkPanel(){const {session}=useSession(),token=session?.sessionToken||'';const load=useCallback((signal:AbortSignal)=>api.networkOverview(token,signal),[token]);const remote=useRemote('network-overview',token,load);return <LiveMap key={token} overview={remote.data} purpose="progress"/>;}
export default function NetworkMap(){const {session}=useSession(),token=session?.sessionToken||'';const load=useCallback((signal:AbortSignal)=>api.networkOverview(token,signal),[token]);const remote=useRemote('network-overview',token,load);return <Page title="Road GIS & Mapping" description="Authoritative road corridors, boundaries and condition layers with live municipal geometry"><WorkspaceBack/>{remote.error&&<Text accessibilityRole="alert" style={styles.error}>{remote.error}</Text>}<LiveMap key={token} overview={remote.data}/><OfflineRoadTools/></Page>;}

export function OfflineNetworkMap({source}:{source:OfflineMapSource}){return <Page title="Road GIS & Mapping" description="Authoritative road corridors, boundaries and condition layers with live municipal geometry"><Text>Saved road network / prepared {new Date(source.preparedAt).toLocaleString('en-ZA')}</Text><LiveMap key={source.key} overview={source.overview} source={source}/></Page>;}
