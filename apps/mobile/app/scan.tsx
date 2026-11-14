import { useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Action, Card, Page, styles } from '../src/components';
import { api, useSession } from '../src/session';
import { errorMessage, type Road } from '../src/api';
import { scanTarget } from '../src/scan-target';
import { WorkspaceBack } from '../src/workspace-ui';
export default function Scan(){
 const {session,selectRoad}=useSession();const router=useRouter();const [permission,requestPermission]=useCameraPermissions();const [value,setValue]=useState('');const [paused,setPaused]=useState(false);const [message,setMessage]=useState('');const [matches,setMatches]=useState<Road[]>([]);const [busy,setBusy]=useState(false);const lock=useRef(false);
 function open(road:Road){selectRoad(road);router.replace({pathname:'/road/[id]',params:{id:road.id}});}
 async function resolve(text:string){if(lock.current||!session)return;lock.current=true;setPaused(true);setBusy(true);setMatches([]);setMessage('');try{const target=scanTarget(text);if(target.id){open(await api.road(session.sessionToken,target.id));return;}const page=await api.roads(session.sessionToken,target.query!,0);const exact=page.items.filter(road=>road.asset_tag.toLowerCase()===target.query!.toLowerCase());if(exact.length===1){open(exact[0]);return;}setMatches(page.items);setMessage(page.total?'Choose the registered asset. Search can match more than one record.':'No authorised matching asset was found.');}catch(error){setMessage(errorMessage(error));}finally{lock.current=false;setBusy(false);}}
 return <Page title="Scan asset" description="Identify a registered asset by QR, barcode or manual search." notice="Scanning identifies an asset; it does not verify it"><WorkspaceBack/>
 {permission?.granted?<View style={{height:300,borderRadius:12,overflow:'hidden'}}>{!paused&&<CameraView style={{flex:1}} facing="back" barcodeScannerSettings={{barcodeTypes:['qr','code128','code39','ean13','ean8','upc_a','upc_e','datamatrix','pdf417']}} onBarcodeScanned={event=>{void resolve(event.data);}}/>}</View>:<Action label="Allow camera scanning" onPress={()=>{void requestPermission();}}/>}
 {paused&&<Action label="Scan another code" disabled={busy} onPress={()=>{setPaused(false);setMatches([]);setMessage('');}}/>}
 <TextInput accessibilityLabel="Manual asset tag or code" placeholder="Asset tag, QR contents or barcode" style={styles.input} value={value} onChangeText={setValue} autoCapitalize="none" maxLength={2000} editable={!busy}/><Action label={busy?'Looking up asset...':'Find asset manually'} disabled={busy||!value.trim()} onPress={()=>{void resolve(value);}}/>
 {!!message&&<Text accessibilityRole="alert" style={styles.body}>{message}</Text>}{matches.map(road=><Card key={road.id} title={road.asset_tag}><Text>{road.name}</Text><Action label="Open registered asset" onPress={()=>open(road)}/></Card>)}
 </Page>;
}
