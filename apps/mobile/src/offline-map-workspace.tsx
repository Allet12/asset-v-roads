import {useEffect,useMemo,useState} from 'react';
import {Text} from 'react-native';
import {Link} from 'expo-router';
import {Card,Page,styles} from './components';
import {useOfflineMapIdentity,offlineMapOwnerMatches} from './offline-map-identity';
import {roadPackStore} from './offline-road-store';
import {createOfflineMapSource} from './offline-road-reader';
import {samePackOwner,type RoadPack} from './offline-road-pack';
import {OfflineNetworkMap} from './network-map';
export function OfflineMapWorkspace(){const identity=useOfflineMapIdentity(),[pack,setPack]=useState<RoadPack|null>(null),[message,setMessage]=useState('Loading saved municipal road coverage…');const owner=identity?.owner;
 useEffect(()=>{let alive=true;setPack(null);if(!owner){setMessage('Unlock saved offline work to view this account’s prepared road map.');return;}void roadPackStore.readPack(owner).then(value=>{if(!alive||!offlineMapOwnerMatches(owner))return;setPack(value);setMessage(value?'':'No complete road map is prepared on this device. Connect and prepare the municipal road network first.');}).catch(error=>{if(alive)setMessage(error instanceof Error?error.message:'Saved road coverage could not be verified.');});return ()=>{alive=false;};},[owner]);
 const source=useMemo(()=>owner&&pack&&samePackOwner(pack.owner,owner)?createOfflineMapSource(owner,pack,roadPackStore,()=>offlineMapOwnerMatches(owner)):null,[owner,pack]);
 if(!source)return <Page title="Road GIS & Mapping" description="Authoritative road corridors, boundaries and condition layers with live municipal geometry"><Card title="Offline road map"><Text>{message}</Text><Link href="/local-notebook" style={styles.link}>Open saved offline work</Link></Card></Page>;
 return <OfflineNetworkMap source={source}/>;
}
