import { useCallback, useRef, useState } from 'react';
import { Text } from 'react-native';
import MapView, { Marker, Polyline, type Region } from 'react-native-maps';
import { Link, useRouter } from 'expo-router';
import { Action, Card, Page, styles } from './components';
import { api, useSession } from './session';
import { useRemote } from './use-remote';
import { parseRoadGeometry } from './map-geometry';
import { ApiError, errorMessage } from './api';
import { LoadState, WorkspaceBack } from './workspace-ui';
import type { Bounds, SpatialPage, NetworkOverview } from './spatial-api';
const boundsOf=(region:Region):Bounds=>({west:Math.max(-180,region.longitude-region.longitudeDelta/2),east:Math.min(180,region.longitude+region.longitudeDelta/2),south:Math.max(-90,region.latitude-region.latitudeDelta/2),north:Math.min(90,region.latitude+region.latitudeDelta/2)});
function LiveMap({overview}:{overview:NetworkOverview}){
 const {session,expire}=useSession();const router=useRouter();const map=useRef<MapView>(null);const bounds=overview.bounds;
 const initial:Region=bounds?{latitude:(bounds.south+bounds.north)/2,longitude:(bounds.west+bounds.east)/2,latitudeDelta:Math.max(0.02,(bounds.north-bounds.south)*1.2),longitudeDelta:Math.max(0.02,(bounds.east-bounds.west)*1.2)}:{latitude:-28.5,longitude:25,latitudeDelta:13,longitudeDelta:18};
 const [region,setRegion]=useState(initial);const [query,setQuery]=useState<{region:Region;cursor:SpatialPage['nextCursor']}|null>(null);const [satellite,setSatellite]=useState(false);const [accumulated,setAccumulated]=useState<SpatialPage>();const [message,setMessage]=useState('');const lock=useRef(false);const [busy,setBusy]=useState(false);const sequence=useRef(0);
 async function load(next:Region,cursor:SpatialPage['nextCursor']=null){if(lock.current||!session)return;lock.current=true;setBusy(true);setMessage('');const version=++sequence.current;try{const zoom=Math.min(22,Math.max(0,Math.round(Math.log2(360/Math.max(next.longitudeDelta,0.00001)))));const result=await api.networkViewport(session.sessionToken,boundsOf(next),zoom,cursor);if(version!==sequence.current)return;setQuery({region:next,cursor:result.nextCursor});setAccumulated(current=>cursor&&current&&result.mode==='features'?{...result,features:[...current.features,...result.features].filter((row,index,rows)=>rows.findIndex(other=>other.id===row.id)===index)}:result);}catch(error){if(error instanceof ApiError&&error.status===401)expire(session.sessionToken);setMessage(errorMessage(error));}finally{lock.current=false;setBusy(false);}}
 const clusters=accumulated?.mode==='clusters'?accumulated.clusters:!accumulated?overview.cells:[];
 let vertices=0,omitted=0;const lines=(accumulated?.features||[]).flatMap(feature=>{const meta=feature.domain_metadata as Record<string,unknown>;return parseRoadGeometry(meta.geometry).lines.flatMap((coordinates,index)=>{vertices+=coordinates.length;if(vertices>160000){omitted++;return [];}return [{feature,coordinates,key:String(feature.id)+':'+index}];});});
 return <Card title="Authorised road network"><Text>{overview.total} indexed road segments: {overview.paved} paved, {overview.gravel} gravel, {overview.other} other. Geographic clusters are counts, not observed GPS or engineering approval.</Text>
 <MapView ref={map} style={{height:480,width:'100%'}} initialRegion={initial} mapType={satellite?'satellite':'standard'} onRegionChangeComplete={setRegion}>
 {clusters.map((cluster,index)=><Marker key={'cluster:'+index} coordinate={{latitude:cluster.lat,longitude:cluster.lng}} title={cluster.count+' road segments'} description="Tap to zoom in" onPress={()=>{const next={latitude:cluster.lat,longitude:cluster.lng,latitudeDelta:Math.max(0.005,region.latitudeDelta/4),longitudeDelta:Math.max(0.005,region.longitudeDelta/4)};setRegion(next);map.current?.animateToRegion(next,500);void load(next);}}/>)}
 {lines.map(({feature,coordinates,key})=><Polyline key={key} coordinates={coordinates} strokeWidth={5} strokeColor={feature.assessmentProgress==='assessed'?'#009b9b':feature.assessmentProgress==='not_assessed'?'#c36337':'#73847e'} tappable onPress={()=>router.push({pathname:'/road/[id]',params:{id:String(feature.id)}})}/>)}
 </MapView><Text>Teal: a TMH 9 observation has been recorded. Orange: explicitly not assessed. Grey: progress unavailable. Both remain subject to independent engineering review.</Text>
 <Action label={busy?'Loading area...':'Search this map area'} disabled={busy} onPress={()=>{void load(region);}}/><Action label={satellite?'Use street map':'Use satellite imagery'} onPress={()=>setSatellite(value=>!value)}/><Action label="Fit network" onPress={()=>{setRegion(initial);map.current?.animateToRegion(initial);setAccumulated(undefined);setQuery(null);}}/>
 {!!message&&<Text accessibilityRole="alert" style={styles.error}>{message}</Text>}{accumulated&&<Text>{accumulated.total} segments in the requested area; {accumulated.features.length} features loaded. Tap a centreline to open Asset360.</Text>}{!!omitted&&<Text>{omitted} line parts are omitted from rendering for device performance. Zoom in for a smaller area.</Text>}
 {query?.cursor&&<Action label="Load more segments in this area" disabled={busy||(accumulated?.features.length||0)>=600} onPress={()=>{void load(query.region,query.cursor);}}/>}
 <Link href="/(tabs)/rrams" style={styles.link}>Open official GIS commissioning in RRAMS</Link>
 </Card>;
}
export default function NetworkMap(){const {session}=useSession();const token=session?.sessionToken||'';const load=useCallback((signal:AbortSignal)=>api.networkOverview(token,signal),[token]);const remote=useRemote('network-overview',token,load);return <Page title="Road GIS & network" description="Viewport queries load authorised segments without downloading the entire register." notice="Source-backed, read-only field map"><WorkspaceBack/><LoadState {...remote}/>{remote.data&&<LiveMap key={token} overview={remote.data}/>}</Page>;}
