import {CachedRoadDetails} from './cached-road-details';
import {OfflineRoadTools} from './offline-road-tools';
import type {OfflineMapSource} from './offline-road-reader';
import {SameAsPreviousAction} from './same-as-previous-action';
import {NetworkMapControls} from './network-map-controls';
import {NetworkProgressMetrics} from './network-progress-metrics';
﻿import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Link} from 'expo-router';
import {ScrollView,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {Action,Card,Page,styles} from './components';
import {api,useSession} from './session';
import {useRemote} from './use-remote';
import {WorkspaceBack} from './workspace-ui';
import {NetworkLengthHeadlines} from './network-length-headlines';
import {NetworkMapLegend} from './network-map-legend';
import {municipalityLines} from './map-boundaries';
import {purposeRoads,type MapPurpose} from './map-purpose';
import {mapsWebConfig} from './config';
import {GoogleMapCanvas} from './google-map-canvas.web';
import {ApiError,errorMessage,validateSearch,type Road} from './api';
import type {RecordData} from './workspace-api';
import type {Bounds,SpatialPage} from './spatial-api';
import {parseRoadGeometry,regionForCoordinates} from './map-geometry';
import {roadInventoryFacts} from './road-inventory-facts';
import {MAX_MAP_FEATURES,NATIONAL_BOUNDS,appendMapPage,drawableRoads,mapProjection,mapZoom,moveMapBounds,sameMapBounds} from './network-map-model';
const surfaceChoices=[['all','All surfaces'],['paved','Paved'],['gravel','Unpaved']];
const subtypeChoices:Record<string,string[][]>={paved:[['flex','Flexible pavement'],['block','Block pavement'],['concrete','Concrete pavement'],['paved_unclassified','Unclassified paved']],gravel:[['gravel','Gravel Road'],['earth','Earth Road'],['gravel_unclassified','Unclassified unpaved']]};
function Choices({label,value,options,onChange}:{label:string;value:string;options:string[][];onChange:(value:string)=>void}){return <View style={{gap:6}}><Text style={s.label}>{label}</Text><View style={s.controls}>{options.map(([id,title])=><Pressable key={id} accessibilityRole="button" accessibilityState={{selected:value===id}} onPress={()=>onChange(id)} style={[s.choice,value===id&&s.selected]}><Text style={{color:value===id?'#fff':'#096e75'}}>{title}</Text></Pressable>)}</View></View>;}
function NetworkWorkspace({token,embedded=false,purpose='condition',source}:{token:string;embedded?:boolean;purpose?:MapPurpose;source?:OfflineMapSource}){
 const {expire}=useSession();const [canvasSize,setCanvasSize]=useState({width:640,height:480});const canvasWidth=canvasSize.width,height=canvasSize.height;
 const overviewLoad=useCallback((signal:AbortSignal)=>api.networkOverview(token,signal),[token]);
 const liveOverview=useRemote('network-overview',source?'':token,overviewLoad);const overview=source?{data:source.overview,loading:false,error:undefined,retry:()=>{}}:liveOverview;
 const [bounds,setBounds]=useState<Bounds>({...NATIONAL_BOUNDS}),[page,setPage]=useState<SpatialPage>(),[searchedBounds,setSearchedBounds]=useState<Bounds>();
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[selected,setSelected]=useState<RecordData>(),[inspect,setInspect]=useState(false);
 const [surface,setSurface]=useState('all'),[subtype,setSubtype]=useState('all'),[progress,setProgress]=useState('all');
 const [input,setInput]=useState(''),[search,setSearch]=useState(''),[searchError,setSearchError]=useState('');
 const [borders,setBorders]=useState(true),[trail,setTrail]=useState(true);
 const [googleReady,setGoogleReady]=useState(false),[googleFailed,setGoogleFailed]=useState(false),[satellite,setSatellite]=useState(false);
 const initialised=useRef(false),touched=useRef(false),sequence=useRef(0),pending=useRef<AbortController|null>(null),alive=useRef(true);
 const requestedBounds=useRef<Bounds|null>(null);
 const drag=useRef<{x:number;y:number;bounds:Bounds;moved:boolean}|null>(null),dragged=useRef(false),panel=useRef<HTMLDivElement>(null);
 useEffect(()=>{const resize=()=>{const rect=panel.current?.getBoundingClientRect();if(rect&&rect.width>0&&rect.height>0)setCanvasSize(current=>current.width===rect.width&&current.height===rect.height?current:{width:rect.width,height:rect.height});};resize();const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(resize);if(panel.current)observer?.observe(panel.current);window.addEventListener('resize',resize);return ()=>{observer?.disconnect();window.removeEventListener('resize',resize);};},[]);
 useEffect(()=>{alive.current=true;return ()=>{alive.current=false;sequence.current++;pending.current?.abort();};},[]);
 useEffect(()=>{if(overview.data&&!initialised.current){initialised.current=true;const area=!touched.current&&overview.data.bounds?overview.data.bounds:bounds;if(!touched.current&&overview.data.bounds)setBounds(area);void load(area);}},[overview.data]);
 const move=useCallback((next:Bounds)=>{touched.current=true;setBounds(current=>sameMapBounds(current,next)?current:next);},[]);
 useEffect(()=>{if(!initialised.current||requestedBounds.current&&sameMapBounds(requestedBounds.current,bounds))return;const timer=setTimeout(()=>void load(bounds),500);return ()=>clearTimeout(timer);},[bounds]);
 const searchLoad=useCallback((signal:AbortSignal)=>source?source.search(search,signal):api.roads(token,search,0,signal),[token,search,source]);
 const matches=useRemote('map-road-search:'+search,search?(source?.key||token):'',searchLoad);
 const scene=useMemo(()=>purposeRoads(page?.features||[],purpose,surface,subtype,progress,purpose==='progress'&&trail),[page?.features,purpose,surface,subtype,progress,trail]);
 const mapLines:ReturnType<typeof drawableRoads>['lines']=useMemo(()=>[...(borders?municipalityLines():[]),...scene.lines],[borders,scene]);
 const clusters=page?.mode==='clusters'?page.clusters:page?[]:overview.data?.cells||[];
 const projection=useMemo(()=>mapProjection(bounds,canvasWidth,height),[bounds,canvasWidth]);
 const ready=useCallback((value:boolean,failed=false)=>{setGoogleReady(value);if(failed)setGoogleFailed(true);},[]);
 async function load(area:Bounds,cursor:SpatialPage['nextCursor']=null){
  requestedBounds.current=area;
  pending.current?.abort();const controller=new AbortController();pending.current=controller;const version=++sequence.current;
  setBusy(true);setMessage('');
  try{const result=await (source?source.viewport(area,mapZoom(area),cursor,controller.signal):api.networkViewport(token,area,mapZoom(area),cursor,controller.signal,{trail:purpose==='progress'}));if(!alive.current||version!==sequence.current)return;setPage(current=>cursor?appendMapPage(current,result):result);setSearchedBounds(area);}
  catch(error){if(!alive.current||version!==sequence.current||controller.signal.aborted)return;if(error instanceof ApiError&&error.status===401)expire(token);setMessage(errorMessage(error));}
  finally{if(alive.current&&version===sequence.current)setBusy(false);}
 }
 function fit(){const next=overview.data?.bounds||NATIONAL_BOUNDS;move(next);setSelected(undefined);setPage(undefined);setSearchedBounds(undefined);sequence.current++;pending.current?.abort();setBusy(false);setMessage('');}
 function zoomCluster(lat:number,lng:number){const x=(lng-(bounds.east+bounds.west)/2)/(bounds.east-bounds.west),y=(lat-(bounds.north+bounds.south)/2)/(bounds.north-bounds.south);const next=moveMapBounds(bounds,x,y,.25);move(next);void load(next);}
 function select(feature:RecordData){if(feature.boundary)return;if(dragged.current){dragged.current=false;return;}setSelected(feature);}
 function find(){try{const query=validateSearch(input);if(!query)throw new Error('Enter a road ID or name.');setSearchError('');setSearch(query);if(query===search)matches.retry();}catch(error){setSearchError(error instanceof ApiError?errorMessage(error):'Enter a valid road ID or name.');}}
 function showRoad(road:Road){setSelected(road);const geometry=parseRoadGeometry(road.domain_metadata.geometry);const region=regionForCoordinates(geometry.lines.flat());if(!region){setMessage('This record has no displayable centreline. Open Asset360 for its recorded details.');return;}const next={west:region.longitude-region.longitudeDelta/2,east:region.longitude+region.longitudeDelta/2,south:region.latitude-region.latitudeDelta/2,north:region.latitude+region.latitudeDelta/2};move(next);void load(next);}
 const moved=!!searchedBounds&&!sameMapBounds(bounds,searchedBounds);
 const selectedFacts=selected?roadInventoryFacts({condition:selected.condition,domain_metadata:selected.domain_metadata as RecordData}):null;
 const content=<View style={{gap:12}}>
 {source&&<Text>Saved road network / prepared {new Date(source.preparedAt).toLocaleString('en-ZA')}</Text>}
 {!embedded&&<WorkspaceBack/>}
 {!embedded&&<Card title="Find a road"><TextInput accessibilityLabel="Find a road on the map" placeholder="Road ID or name" style={styles.input} value={input} onChangeText={setInput} maxLength={80} onSubmitEditing={find}/><View style={s.controls}><Action label="Find road" onPress={find}/><Link href={source?"/local-notebook":"/roads"} style={styles.link}>{source?"Open saved roads":"Open road register"}</Link></View>
 {!!searchError&&<Text style={styles.error}>{searchError}</Text>}{matches.loading&&<Text>Searching authorised roads...</Text>}{matches.error&&<Text accessibilityRole="alert" style={styles.error}>{matches.error}</Text>}
 {matches.data&&<><Text>{matches.data.total} matching records. Showing up to 25; use the register for further pages.</Text>{matches.data.items.map(road=><Pressable key={road.id} accessibilityRole="button" style={s.result} onPress={()=>showRoad(road)}><Text style={styles.link}>{road.asset_tag} - {road.name}</Text></Pressable>)}</>}
 </Card>}
 <Card compact title={purpose==='progress'?'Road Network Map':'Road GIS & Mapping'}>
 {!embedded&&<View style={s.controls}><Action label={busy?'Loading area...':'Search this map area'} disabled={busy} onPress={()=>void load(bounds)}/><Action variant="secondary" label="Zoom in" onPress={()=>move(moveMapBounds(bounds,0,0,.5))}/><Action variant="secondary" label="Zoom out" onPress={()=>move(moveMapBounds(bounds,0,0,2))}/><Action variant="secondary" label="Fit network" onPress={fit}/>{googleReady&&<Action variant="secondary" label={satellite?'Street map':'Satellite'} onPress={()=>setSatellite(value=>!value)}/>}<Action variant="secondary" label="Full screen" onPress={()=>{void panel.current?.requestFullscreen?.().catch(()=>setMessage('Full screen is unavailable in this browser.'));}}/></View>}
 {embedded&&<NetworkMapControls progressMap surface={surface} onSurface={value=>{setSurface(value);setSubtype('all');}} borders={borders} onBorders={()=>setBorders(value=>!value)} progress={progress} onProgress={setProgress} trail={trail} onTrail={()=>setTrail(value=>!value)} busy={busy} refresh={()=>void load(bounds)} satellite={satellite} onSatellite={()=>setSatellite(value=>!value)} reset={fit} mapReady={googleReady}/>}
 <div ref={panel} data-testid="browser-network-map" style={{height:480,position:'relative',overflow:'hidden',borderRadius:12,background:'#edf5f3',width:'100%'}}>
 {!source&&mapsWebConfig.browserKey&&!googleFailed&&<div style={{position:'absolute',inset:0,visibility:googleReady?'visible':'hidden'}}><GoogleMapCanvas browserKey={mapsWebConfig.browserKey} bounds={bounds} lines={mapLines} clusters={clusters} satellite={satellite} onBounds={move} onSelect={select} onReady={ready}/></div>}
 {!googleReady&&<svg width="100%" height="100%" viewBox={`0 0 ${canvasWidth} ${height}`} role="group" aria-label="Interactive recorded road geometry. Arrow keys pan; plus and minus zoom." tabIndex={0} style={{touchAction:'pan-y',cursor:'grab'}}
 onPointerDown={event=>{if(event.button!==0)return;drag.current={x:event.clientX,y:event.clientY,bounds,moved:false};dragged.current=false;}}
 onPointerMove={event=>{const start=drag.current;if(!start)return;const rect=event.currentTarget.getBoundingClientRect(),dx=(event.clientX-start.x)*canvasWidth/rect.width,dy=(event.clientY-start.y)*height/rect.height;if(Math.abs(dx)+Math.abs(dy)<4)return;start.moved=true;dragged.current=true;event.currentTarget.setPointerCapture(event.pointerId);const original=mapProjection(start.bounds,canvasWidth,height),origin=original.coordinate(0,0),next=original.coordinate(dx,dy);move(moveMapBounds(start.bounds,-(next.longitude-origin.longitude)/(start.bounds.east-start.bounds.west),-(next.latitude-origin.latitude)/(start.bounds.north-start.bounds.south)));}}
 onPointerUp={event=>{drag.current=null;if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);}}
 onPointerCancel={()=>{drag.current=null;}}
 onKeyDown={event=>{const action:Record<string,()=>Bounds>={ArrowLeft:()=>moveMapBounds(bounds,-.25,0),ArrowRight:()=>moveMapBounds(bounds,.25,0),ArrowUp:()=>moveMapBounds(bounds,0,.25),ArrowDown:()=>moveMapBounds(bounds,0,-.25),'+':()=>moveMapBounds(bounds,0,0,.5),'=':()=>moveMapBounds(bounds,0,0,.5),'-':()=>moveMapBounds(bounds,0,0,2)};if(event.target===event.currentTarget&&action[event.key]){event.preventDefault();move(action[event.key]());}}}>
 <title>Recorded road network geometry</title>
 {Array.from({length:11},(_,i)=><g key={i} pointerEvents="none"><line x1={i*canvasWidth/10} x2={i*canvasWidth/10} y1={0} y2={height} stroke="#d7e7e3"/><line x1={0} x2={canvasWidth} y1={i*height/10} y2={i*height/10} stroke="#d7e7e3"/></g>)}
 {mapLines.map(line=>{const points=line.coordinates.map(point=>{const p=projection.point(point);return `${p.x.toFixed(2)},${p.y.toFixed(2)}`;}).join(' ');return <g key={line.key}><polyline points={points} fill="none" stroke={line.style.outer} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none"/><polyline points={points} fill="none" stroke={line.style.inner} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none"/><polyline points={points} fill="none" stroke="transparent" strokeWidth={22} role="button" aria-label={'Inspect '+line.feature.asset_tag} tabIndex={0} onClick={()=>select(line.feature)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();select(line.feature);}}}/></g>;})}
 {clusters.map((cluster,index)=>{const p=projection.point({latitude:cluster.lat,longitude:cluster.lng});return <g key={index} transform={`translate(${p.x},${p.y})`} role="button" aria-label={'Zoom to '+cluster.count+' road records'} tabIndex={0} onClick={()=>{if(!dragged.current)zoomCluster(cluster.lat,cluster.lng);}} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();zoomCluster(cluster.lat,cluster.lng);}}}><circle r={23} fill="#096e75" stroke="#fff" strokeWidth={3}/><text textAnchor="middle" dominantBaseline="central" fill="#fff" fontSize={13}>{cluster.count}</text></g>;})}
 </svg>}
 </div>
 {!googleReady&&<Text style={styles.body}>{googleFailed?'Street/satellite maps are unavailable. ':''}Recorded geometry view. No street or satellite imagery is shown. Drag horizontally on touch, drag with a mouse, or use the map controls.</Text>}
 {overview.loading&&<Text>Loading the municipality overview...</Text>}{overview.error&&<><Text accessibilityRole="alert">The overview is unavailable. Area queries remain available.</Text><Action variant="secondary" label="Retry overview" onPress={overview.retry}/></>}
 {!!message&&<Text accessibilityRole="alert" style={styles.error}>{message}</Text>}
 {moved&&<Text>Showing the last searched area's data. Search this map area to refresh.</Text>}
 {!embedded&&(page?<Text>{page.total} road records in the last search; {page.features.length} individual records loaded. {new Set(scene.lines.map(line=>line.feature.id)).size} loaded roads match the display filters.</Text>:<Text>Cluster numbers represent road records, not kilometres. Zoom into an area, then search to load its centrelines.</Text>)}
 {!embedded&&page?.mode==='clusters'&&<Text>Zoom in further for individual road geometry. Surface and progress filters apply to loaded roads, not cluster totals.</Text>}
 {!!scene.omitted&&<Text>{scene.omitted} invalid or oversized geometry parts are omitted. Zoom in and search a smaller area.</Text>}
 {page?.nextCursor&&<Action label="Load more in this area" disabled={busy||moved||page.features.length>=MAX_MAP_FEATURES} onPress={()=>{if(searchedBounds)void load(searchedBounds,page.nextCursor);}}/>}
 {!!page&&page.features.length>=MAX_MAP_FEATURES&&<Text>Device display limit reached. Zoom in and search a smaller area.</Text>}
 {!embedded&&<Choices label="Surface" value={surface} options={surfaceChoices} onChange={value=>{setSurface(value);setSubtype('all');}}/>}
 {!embedded&&surface!=='all'&&<Choices label="Surface subcategory" value={subtype} options={[["all","All subcategories"],...(subtypeChoices[surface]||[])]} onChange={setSubtype}/>}
 {!embedded&&purpose==='progress'&&<Choices label="Assessment progress" value={progress} options={[["all","All progress"],["assessed","Assessment recorded"],["not_assessed","Explicitly not assessed"],["unknown","Progress unavailable"]]} onChange={setProgress}/>}
 {purpose==='progress'&&<NetworkProgressMetrics features={page?.features||[]}/>}<NetworkMapLegend purpose={purpose}/>
 </Card>
 {selected&&selectedFacts&&<Card title={String(selected.name||selected.asset_tag||'Selected road')}><Text>{String(selected.asset_tag||'')}</Text><Text>Length: {selectedFacts.length}</Text><Text>Surface: {selectedFacts.surface}{selectedFacts.subtype?' - '+selectedFacts.subtype:''}</Text><Text>Condition: {selectedFacts.condition}</Text><>{source?<Action variant="secondary" label="Inspect road" onPress={()=>setInspect(true)}/>:<Link href={{pathname:'/road/[id]',params:{id:String(selected.id)}}} style={styles.link}>Inspect road</Link>}</>{purpose==='progress'&&<SameAsPreviousAction key={String(selected.id)} assetId={String(selected.id)}/>}<Action variant="secondary" label="Close selected road" onPress={()=>setSelected(undefined)}/></Card>}
 {source&&inspect&&selected&&<CachedRoadDetails feature={selected} onClose={()=>setInspect(false)}/>}
 {!source&&!embedded&&<OfflineRoadTools/>}
 {embedded&&<View style={s.controls}><Link href="/roads" style={styles.link}>View road register</Link><Link href="/network-map" style={styles.link}>View full road GIS</Link></View>}
 </View>;
 return embedded?content:<Page title="Road GIS & Mapping" description="Authoritative road corridors, boundaries and condition layers with live municipal geometry">{content}</Page>;
}
export function RoadNetworkPanel(){const {session}=useSession();return session?<NetworkWorkspace key={session.sessionToken} token={session.sessionToken} embedded purpose="progress"/>:null;}
export default function NetworkMap(){const {session}=useSession();return session?<NetworkWorkspace key={session.sessionToken} token={session.sessionToken}/>:null;}
export function OfflineNetworkMap({source}:{source:OfflineMapSource}){return <NetworkWorkspace key={source.key} token="" source={source}/>;}
const s=StyleSheet.create({compact:{minHeight:34,paddingHorizontal:10,paddingVertical:8,borderWidth:1,borderColor:'#cfe6e4',borderRadius:7,backgroundColor:'#fff'},compactSelected:{backgroundColor:'#e4faf5',borderColor:'#00a59e'},compactText:{fontSize:12,color:'#13515a',fontWeight:'600'},controls:{flexDirection:'row',flexWrap:'wrap',gap:9},label:{fontWeight:'700',color:'#10383e'},choice:{padding:11,borderWidth:1,borderColor:'#c3d9df',borderRadius:8,minHeight:44,justifyContent:'center',backgroundColor:'#fff'},selected:{backgroundColor:'#096e75',borderColor:'#096e75'},result:{borderBottomWidth:1,borderBottomColor:'#dce8e9'}});
