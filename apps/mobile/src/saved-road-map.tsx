import {useState} from 'react';
import {Text,View} from 'react-native';
import {Action} from './components';
import RecordedRoadMap from './recorded-road-map';

export function SavedRoadMap({asset}:{asset:{name:string;domain_metadata?:Record<string,unknown>}}){
 const [open,setOpen]=useState(false);
 return <View style={{gap:12}}><Action variant="secondary" label={(open?'Hide map for ':'View map for ')+asset.name} onPress={()=>setOpen(value=>!value)}/>{open&&<><RecordedRoadMap geometry={asset.domain_metadata?.geometry} gps={null} title={asset.name}/><Text>Saved road geometry. Street and satellite imagery require a connection. Saved records may be outdated.</Text></>}</View>;
}
