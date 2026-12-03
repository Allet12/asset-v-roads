import { AppAlert as Alert } from '../src/app-alert';
﻿import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { Action, Card, Page, styles } from '../src/components';
import { Entry } from '../src/assessment-flows';
import { api, useSession } from '../src/session';
import { ApiError, errorMessage, type Asset360 } from '../src/api';
import { useRemote } from '../src/use-remote';
import { can } from '../src/workflows';
import { registerPayload, registerIsLocked, type RegisterValues } from '../src/register-fields';
import { WorkspaceBack } from '../src/workspace-ui';
import type { Field } from '../src/assessment-fields';
import {ROAD_SURFACE_SUBTYPES} from '../src/vendor/assessment-surface-types.mjs';
function Editor({asset}:{asset?:Asset360}){
 const {session,selectRoad}=useSession();const router=useRouter();const [profile,setProfile]=useState(asset?.capture_profile||'road-linear');
 const previous=asset?.domain_metadata||{};const locked=registerIsLocked(previous);
 const [values,setValues]=useState<RegisterValues>(()=>({assetTag:asset?.asset_tag||'',name:asset?.name||'',serialNumber:asset?.serial_number||'',custodian:asset?.current_custodian_name||'',condition:asset?.condition||'Unknown',...Object.fromEntries(Object.entries(previous).filter(([,value])=>value==null||typeof value!=='object').map(([key,value])=>[key,value==null?'':String(value)])),geometry:previous.geometry?JSON.stringify(previous.geometry):''}));
 const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');const [saved,setSaved]=useState(false);const [uncertain,setUncertain]=useState(false);
 const disabled=busy||saved||uncertain;
 const fields:Field[]=[...(!asset?[{key:'assetTag',label:'Unique asset tag',max:90}]:[]),{key:'name',label:'Road or structure name',max:150},{key:'municipality',label:'Municipality',max:150},{key:'ward',label:'Ward',max:100},{key:'village',label:'Village or settlement',max:100},{key:'roadSurface',label:'Recorded road surface',options:['Paved','Gravel'],optionLabels:{Gravel:'Unpaved'}},{key:'roadSurfaceSubtype',label:'Surface subcategory',options:[...(ROAD_SURFACE_SUBTYPES[values.roadSurface]||[]),...(asset?(values.roadSurface==='Paved'?['Block Paved','Flex Pave','Concrete']:['Earth','Ashfield','Reflect','Lock']):[])]},{key:'widthM',label:'Measured width (metres)',numeric:true},{key:'startKm',label:'Start chainage km (optional)',numeric:true},{key:'endKm',label:'End chainage km (optional)',numeric:true},{key:'classification',label:'Road classification as recorded',max:100},{key:'functionalClass',label:'Functional class as recorded',max:12},{key:'proclaimed',label:'Proclamation status',options:['Unverified','Proclaimed','Unproclaimed']},...(profile==='civil-structure'?[{key:'structureType',label:'Structure category',options:['Bridge','Major Culvert','Minor Culvert','Retaining Wall','Gantry','Tunnel','Low-Level Bridge','Low-Level River Crossing','Light Mast']}]:[]),{key:'geometry',label:'Recorded centreline GeoJSON (optional; WGS84 longitude/latitude)',max:200000}];
 async function save(){if(disabled||!session)return;setBusy(true);setMessage('');try{
  const payload=locked?{serialNumber:values.serialNumber,custodian:values.custodian,condition:values.condition}:registerPayload(values,profile,previous,!asset);
  if(asset)await api.editAsset(session.sessionToken,asset.id,asset.revision!,payload);else await api.createAsset(session.sessionToken,payload);
  setSaved(true);setMessage(asset?'Asset changes saved.':'Asset registered. It is not an engineering-approved road.');
 }catch(error){setUncertain(error instanceof ApiError&&(error.status===0||error.status>=500));setMessage(error instanceof ApiError?errorMessage(error):error instanceof Error?error.message:'Could not save.');}finally{setBusy(false);}}
 return <Card title={asset?'Edit registered asset':'Register a field-discovered asset'}>
 {locked&&<><Text>RRAMS owns this road's official register fields. Only the field attributes below can be changed here.</Text><Link href="/(tabs)/rrams" style={styles.link}>Open official register in RRAMS</Link></>}
 {!asset&&<Entry field={{key:'profile',label:'Record type',options:['road-linear','civil-structure']}} value={profile} disabled={disabled} onChange={value=>{if(value)setProfile(value);}}/>}
 {!locked&&fields.map(field=><Entry key={field.key} field={field} value={values[field.key]||''} disabled={disabled} onChange={value=>setValues(current=>({...current,[field.key]:value,...(field.key==='roadSurface'?{roadSurfaceSubtype:''}:{})}))}/>)}
 {[{key:'serialNumber',label:'Road reference / serial',max:120},{key:'custodian',label:'Responsible authority / custodian as recorded',max:150},{key:'condition',label:'Observed condition',options:['Unknown','Good','Fair','Poor','Very Poor']}].map(field=><Entry key={field.key} field={field} value={values[field.key]||''} disabled={disabled} onChange={value=>setValues(current=>({...current,[field.key]:value}))}/>)}
 <Text>Enter source-backed register facts only. GPS observations are separate from surveyed centreline geometry.</Text>
 {!!message&&<Text accessibilityRole="alert" style={styles.body}>{message}</Text>}
 <Action label={busy?'Saving...':asset?'Save asset changes':'Register asset'} disabled={disabled||!!asset&&!Number.isInteger(asset.revision)} onPress={()=>Alert.alert('Save register changes?','These fields will be recorded under your account. RRAMS ownership and server validation still apply.',[{text:'Cancel',style:'cancel'},{text:'Save',onPress:()=>{void save();}}])}/>
 {uncertain&&<Text>The result is uncertain. Search the asset tag and inspect the server record before creating or changing another record.</Text>}
 {saved&&<Action label="Open register" onPress={()=>router.replace('/(tabs)/roads')}/>}
 </Card>;
}
export default function RegisterAsset(){
 const {session}=useSession();const params=useLocalSearchParams<{id?:string}>();const token=session?.sessionToken||'';const allowed=!!session&&can(session.user,'assets.write');
 const load=useCallback((signal:AbortSignal)=>api.asset360(token,params.id||'',signal),[token,params.id]);const remote=useRemote('register-editor:'+params.id,params.id&&allowed?token:'',load);
 return <Page title={params.id?'Edit asset':'Register road or structure'} description="Record authorised, source-backed asset information." notice="Official RRAMS-owned register fields remain protected"><WorkspaceBack/>{!allowed?<Text>Your account cannot edit the register.</Text>:params.id?<>{remote.loading&&<Text>Loading current revision...</Text>}{remote.error&&<Text style={styles.error}>{remote.error}</Text>}{remote.data&&<Editor key={remote.data.id+':'+remote.data.revision} asset={remote.data}/>}</>:<Editor/>}</Page>;
}
