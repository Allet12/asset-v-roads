import {ApiError} from './api';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Text,View} from 'react-native';
import {Link} from 'expo-router';
import {Action,Card,styles} from './components';
import {api,useSession} from './session';
import {useNotebook} from './notebook';
import {prepareRoadPack,type RoadPack} from './offline-road-pack';
import {roadPackStore} from './offline-road-store';
import {assertOfflineMapOwner,offlineMapOwnerMatches,useOfflineMapIdentity} from './offline-map-identity';
import {AppAlert} from './app-alert';
export function OfflineRoadTools(){
 const {session,preview,expire}=useSession(),{owner}=useNotebook(),identity=useOfflineMapIdentity();const [pack,setPack]=useState<RoadPack|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');const operation=useRef<AbortController|null>(null),current=useRef(session?.sessionToken);current.current=session?.sessionToken;
 const read=useCallback(async()=>{if(!owner)return;try{assertOfflineMapOwner(owner);setPack(await roadPackStore.readPack(owner));}catch(error){setMessage(error instanceof Error?error.message:'Prepared road map could not be read.');}},[owner,identity]);
 useEffect(()=>{setPack(null);setMessage('');void read();return ()=>operation.current?.abort();},[read,session?.sessionToken]);
 const available=!!owner&&!!session&&!preview&&offlineMapOwnerMatches(owner);
 async function prepare(){if(!available||!owner||!session||operation.current)return;const token=session.sessionToken,controller=new AbortController();operation.current=controller;setBusy(true);setMessage('Verifying municipal road coverage…');
  const valid=()=>!controller.signal.aborted&&current.current===token&&offlineMapOwnerMatches(owner);
  try{const [user,workspace]=await Promise.all([api.me(token),api.workspace(token)]);if(!valid()||user.id!==owner.userId||workspace.id!==owner.entityId)throw Error('Account or municipality changed. Preparation stopped.');
   const completed=await prepareRoadPack({owner,store:roadPackStore,signal:controller.signal,valid,overview:signal=>api.networkOverview(token,signal),viewport:(bounds,cursor,signal)=>api.networkViewport(token,bounds,15,cursor,signal),progress:(saved,expected,requests)=>{if(valid())setMessage(saved.toLocaleString('en-ZA')+' / '+expected.toLocaleString('en-ZA')+' distinct roads saved · '+requests+' source requests');}});
   if(valid()){setPack(completed);setMessage('All '+completed.overview.total.toLocaleString('en-ZA')+' municipal road geometries verified on this device.');}
  }catch(error){if(error instanceof ApiError&&error.status===401)expire(token);if(current.current===token)setMessage(error instanceof Error?error.message:'Offline preparation failed. Previously prepared roads were retained.');}finally{operation.current=null;setBusy(false);}
 }
 return <Card title="Offline road map"><Text style={styles.body}>Prepare the authorised municipal road network on this device before leaving coverage. Saved geometry and recorded road conditions remain available in the offline workspace.</Text>{pack&&<Text>{pack.overview.total.toLocaleString('en-ZA')} roads · prepared {new Date(pack.preparedAt).toLocaleString('en-ZA')}</Text>}<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><Action label="Prepare all roads offline" disabled={!available||busy} onPress={()=>AppAlert.alert('Prepare all roads offline?','This downloads the complete authorised municipal road geometry. Keep the app open while preparation runs. Existing field drafts and original photographs are retained.',[{text:'Cancel',style:'cancel'},{text:'Prepare',onPress:()=>void prepare()}])}/>{busy&&<Action label="Cancel preparation" onPress={()=>operation.current?.abort()}/>}<Link href="/offline-map" style={styles.link}>Open offline road map</Link></View><Text style={styles.body}>Street and satellite imagery require a connection. No imagery is included in this road-geometry download.</Text>{!!message&&<Text accessibilityRole="status">{message}</Text>}</Card>;
}
