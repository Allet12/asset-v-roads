import {useNotebook} from '../src/notebook';
import {automaticOfflineReady} from '../src/automatic-offline';
import {roadTrackUpdate,sameTrackUpdate} from '../src/road-track-update';
import {roadMetadataRecord} from '../src/road-metadata-queue';
import {readRoadMetadataRecords,writeRoadMetadataRecord} from '../src/evidence-vault';
import {notifyRoadMetadataQueued} from '../src/road-metadata-events';
import {RoadMetadataStatus} from '../src/road-metadata-status';
import {registerIsLocked} from '../src/register-fields';
import {useCallback,useEffect,useRef,useState} from 'react';
import {AppState,Text,View} from 'react-native';
import {useLocalSearchParams} from 'expo-router';
import * as Location from 'expo-location';
import * as Crypto from 'expo-crypto';
import {Action,Card,Page,styles} from '../src/components';
import {api,useSession} from '../src/session';
import {apiConfig} from '../src/config';
import {useRemote} from '../src/use-remote';
import {acceptTrackFix,emptyTrack,trackGeoJson,trackObservation,trackQualityLimit,type TrackState,type TrackObservation} from '../src/field-track';
import {readTrack,writeTrack} from '../src/field-track-store';
import {createReportFiles} from '../src/report-files';
import RecordedRoadMap from '../src/recorded-road-map';
import {can} from '../src/workflows';
export default function RecordTrack(){
 const {id:raw}=useLocalSearchParams<{id:string}>(),id=typeof raw==='string'?raw:'';
 const {session,preview,selectedRoad}=useSession(),token=session?.sessionToken||'',userId=session?.user.id||'';
 const owner={project:apiConfig.baseUrl,userId,assetId:id};const notebook=useNotebook();
 const load=useCallback((signal:AbortSignal)=>api.asset360(token,id,signal),[token,id]),remote=useRemote('track-asset:'+id,/^[0-9a-f-]{36}$/i.test(id)?token:'',load);
 const policyLoad=useCallback((signal:AbortSignal)=>api.verificationPolicy(token,signal),[token]),policy=useRemote('verification-policy',token,policyLoad);
 const limit=trackQualityLimit(policy.data),asset=remote.data||(selectedRoad?.id===id?selectedRoad:null);
 const [state,setState]=useState<TrackState>(),[ready,setReady]=useState(false),[recording,setRecording]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const scope=JSON.stringify([token,userId,id]),identity=useRef(scope);identity.current=scope;
 const current=useRef<TrackState|undefined>(undefined),watch=useRef<Location.LocationSubscription|null>(null),active=useRef(false),timer=useRef<ReturnType<typeof setTimeout>|null>(null),mounted=useRef(true),lock=useRef(false);
 const updateRegister=!!session&&!!asset&&!registerIsLocked(asset.domain_metadata)&&can(session.user,'assets.write');
 const allowed=!!session&&!preview&&['verification.write','verification.capture','assets.write'].some(permission=>can(session.user,permission));
 async function persist(value:TrackState){try{await writeTrack(owner,value);}catch(error){if(mounted.current&&identity.current===scope){setReady(false);setMessage(error instanceof Error?error.message:'Field track could not be saved.');}throw error;}}
 const pause=()=>{active.current=false;watch.current?.remove();watch.current=null;setRecording(false);if(timer.current){clearTimeout(timer.current);timer.current=null;}if(current.current)void persist(current.current).catch(()=>{});};
 useEffect(()=>{mounted.current=true;let alive=true;setReady(false);setState(undefined);current.current=undefined;if(!userId)return ()=>{alive=false;};void readTrack(owner).then(saved=>{if(!alive)return;const next=saved||{...owner,version:1 as const,draft:emptyTrack(),observations:[]};current.current=next;setState(next);setReady(true);}).catch(error=>{if(alive)setMessage(error instanceof Error?error.message:'Saved field track could not be opened.');});return ()=>{alive=false;mounted.current=false;active.current=false;watch.current?.remove();watch.current=null;if(timer.current)clearTimeout(timer.current);const last=current.current;if(last&&last.userId===owner.userId&&last.assetId===owner.assetId)void writeTrack(owner,last).catch(()=>{});};},[id,userId,token]);
 useEffect(()=>{const listener=AppState.addEventListener('change',value=>{if(value!=='active')pause();});return ()=>listener.remove();},[id,userId]);
 useEffect(()=>{if(!allowed)pause();},[allowed]);
 function update(next:TrackState){current.current=next;setState(next);if(!timer.current)timer.current=setTimeout(()=>{timer.current=null;if(current.current)void persist(current.current).catch(()=>{pause();});},1000);}
 async function start(){if(!allowed||!ready||!asset||lock.current||active.current)return;lock.current=true;setBusy(true);try{if((await Location.requestForegroundPermissionsAsync()).status!=='granted')throw Error('Precise location permission denied. Enable it for this browser.');if(!mounted.current||identity.current!==scope||!allowed)return;active.current=true;setRecording(true);setMessage('Recording · precise GPS');const subscription=await Location.watchPositionAsync({accuracy:Location.Accuracy.Highest,timeInterval:1000,distanceInterval:0},position=>{if(!active.current||identity.current!==scope||!current.current)return;const result=acceptTrackFix(current.current.draft,position,limit);update({...current.current,draft:result.track});if(result.reason==='limit'){pause();setMessage('5,000 points reached. Save a separate road segment.');}else setMessage(result.reason==='accuracy'?'Waiting for a more accurate GPS fix…':result.reason==='stale'?'Waiting for a fresh satellite fix…':result.reason==='jump'?'Implausible GPS jump rejected; keep moving normally.':result.reason==='spacing'?'Recording · precise GPS':'Recording · precise GPS');});if(!active.current||!mounted.current||identity.current!==scope)subscription.remove();else watch.current=subscription;}catch(error){pause();setMessage(error instanceof Error?error.message:'GPS unavailable; move into open sky.');}finally{lock.current=false;if(mounted.current)setBusy(false);}}
 async function exportObservation(record:TrackObservation){const files=await createReportFiles();try{const name='AVR-Field-Track-'+record.assetTag.replace(/[^a-z0-9_-]/gi,'_').slice(0,70)+'-'+record.id.slice(0,8)+'.geojson';await files.write(name,trackGeoJson(record));await files.share(name,'application/geo+json');}finally{await files.cleanup();}}
 async function save(){
  if(lock.current||!allowed||!ready||!asset||!current.current)return;lock.current=true;setBusy(true);pause();
  try{
   const observation=current.current.pendingObservation||trackObservation(current.current.draft,asset,userId,Crypto.randomUUID(),limit);
   if(!current.current.pendingObservation){const staged={...current.current,pendingObservation:observation};await persist(staged);if(!mounted.current||identity.current!==scope)return;current.current=staged;setState(staged);}
   let status='';
   if(updateRegister){
    const workspace=notebook.owner;if(!workspace||workspace.userId!==userId||!automaticOfflineReady(workspace))throw Error('Unlock the encrypted workspace before queuing a register update. Your recorded GPS points were retained.');
    const rows=await readRoadMetadataRecords(workspace);if(rows.unrecoverable.includes(observation.id))throw Error('The queued GPS update is damaged. Its encrypted bytes were preserved.');
    const existing=rows.find(row=>row.id===observation.id);
    if(existing){const frozen=roadMetadataRecord(existing);if(!sameTrackUpdate(frozen,observation))throw Error('Queued GPS geometry differs. Both records were preserved.');status=frozen.data.state;}
    else{const queued=roadTrackUpdate(asset,observation);await writeRoadMetadataRecord(workspace,queued.id,queued.data,0);status='Queued';notifyRoadMetadataQueued();}
   }
   const next={...current.current,draft:emptyTrack(),pendingObservation:undefined,observations:[...current.current.observations.filter(row=>row.id!==observation.id).slice(-4),observation]};
   await persist(next);if(!mounted.current||identity.current!==scope)return;current.current=next;setState(next);
   if(updateRegister)setMessage(status==='Received'?'Road GPS track and measured kilometres confirmed by the register.':status==='Conflict'?'Track retained. Review the current register before applying this GPS update.':'Road GPS track and measured '+observation.lengthKm.toFixed(3)+' km saved on this device for offline sync.');
   else try{await exportObservation(observation);setMessage('Field GPS track saved on this device and exported for RRAMS review. Master road geometry was not changed.');}catch{setMessage('Field track saved on this device. GeoJSON download was blocked; the original RRAMS road was not modified.');}
  }catch(error){if(mounted.current&&identity.current===scope)setMessage(error instanceof Error?error.message:'Field track not saved.');}
  finally{lock.current=false;if(mounted.current&&identity.current===scope)setBusy(false);}
 }

 const track=state?.draft;
 return <Page title="Record track" description={asset?asset.asset_tag+' · '+asset.name:'Capture an independent GPS field track'}>
 {!allowed&&<Text>Sign in with field capture permission before recording a track.</Text>}
 <Text accessibilityLiveRegion="polite">{message}</Text>
 <Card title="GPS track recorder"><View style={{flexDirection:'row',gap:24,flexWrap:'wrap'}}><Text>{track?.coordinates.length||0} points</Text><Text>{((track?.distanceM||0)/1000).toFixed(3)} km</Text><Text>{track?.rejected||0} rejected fixes</Text><Text>Accuracy threshold: {limit} m</Text></View>
 {track&&track.coordinates.length>=1?<RecordedRoadMap title="Live GPS track" geometry={track.coordinates.length>=2?{type:'LineString',coordinates:track.coordinates}:null} gps={{longitude:track.coordinates.at(-1)![0],latitude:track.coordinates.at(-1)![1],accuracy:track.worstAcceptedAccuracyM,capturedAt:new Date(track.lastFixTimestamp).toISOString()}}/>:<Text style={styles.body}>The road will appear here from the first accepted GPS fix. Tap Start recording at the road.</Text>}
 <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><Action label={recording?'Recording':'Start recording'} disabled={!allowed||!ready||!asset||busy||recording||!!state?.pendingObservation||track?.coordinates.length===5000} onPress={()=>void start()}/><Action label="Pause" disabled={!recording} onPress={pause}/><Action label={updateRegister?"Use this track":"Save field track"} disabled={!allowed||!ready||busy||(track?.coordinates.length||0)<2} onPress={()=>void save()}/></View>
 <Text style={styles.body}>{updateRegister?"Measured kilometres are the cumulative distances between accepted GPS fixes, not manually entered chainage or a guess from the endpoints.":"An observed field track on an RRAMS-managed road is an independent measurement, NEVER a replacement for the authoritative RRAMS centreline."}</Text></Card>
 <RoadMetadataStatus assetId={id}/>
 {state?.observations.map(record=><Card key={record.id} title={record.capturedAt}><Text>{record.lengthKm.toFixed(3)} km · {record.recordedPoints} points</Text><Action label="Export GeoJSON" disabled={busy} onPress={()=>{if(lock.current)return;lock.current=true;setBusy(true);void exportObservation(record).catch(error=>setMessage(error instanceof Error?error.message:'Export failed.')).finally(()=>{lock.current=false;setBusy(false);});}}/></Card>)}
 </Page>;
}
