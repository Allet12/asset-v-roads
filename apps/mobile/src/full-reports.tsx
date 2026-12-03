import { AppAlert as Alert } from './app-alert';
import { useEffect, useRef, useState } from 'react';
import {Text,View,Pressable,useWindowDimensions} from 'react-native';
import {useRouter} from 'expo-router';
import {WebsiteIcon} from './website-icon';
import { Action, Card, styles } from './components';
import { api,useSession } from './session';
import { createReportFiles } from './report-files';
import { completeRegister,exportAsset } from './complete-register';
import { registerFeature } from './register-feature';
import { NETWORK_DISPLAY_COLUMNS,RRAMS_CSV_COLUMNS,formatCsv,networkDisplayRow,roadForRrams } from './vendor/network-register-export.mjs';
import type { RecordData } from './workspace-api';
const labels={network:'Road Network Register - complete',structures:'Road Structures Inventory - complete',verification:'Road Verification Status - complete',geojson:'Register GeoJSON - complete',tmh9:'TMH 9 Draft Assessments',issues:'Road Issues Register - latest 1000',audit:'Road Evidence Audit - latest 500 events',rrams:'RRAMS CSV preflight and handoff ZIP'};
type Kind=keyof typeof labels;
const csv=(rows:unknown[][])=>formatCsv(rows,{spreadsheetSafe:true});
const plain=(rows:unknown[][],safe=true)=>formatCsv(rows,{spreadsheetSafe:safe}).replace(/^\uFEFF/,'');
export function FullReports({only,website=false}:{only?:readonly Kind[];website?:boolean}={}){
 const displayLabels:Record<Kind,string>=website?{network:'Road Network Register',structures:'Road Structures Inventory',verification:'Road Verification Status',geojson:'Register GeoJSON',tmh9:'TMH 9 Draft Assessments',issues:'Road Issues Register',audit:'Road Evidence Audit',rrams:'RRAMS CSV preflight and handoff ZIP'}:labels;
 const {width}=useWindowDimensions(),router=useRouter();
 const {session}=useSession();const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');const current=useRef<AbortController|null>(null);const mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;current.current?.abort();};},[]);
 async function generate(kind:Kind){if(current.current||!session)return;const controller=new AbortController();current.current=controller;setBusy(true);setMessage('Preparing an authorised export...');let cleanup=async()=>{};const token=session.sessionToken;const encoder=new TextEncoder();
  const report='AssetV-'+kind+'-'+new Date().toISOString().slice(0,10)+(kind==='geojson'?'.geojson':kind==='rrams'?'.zip':'.csv');
  const progress=(read:number,total:number)=>{if(mounted.current)setMessage('Read '+read+' of '+total+' authorised infrastructure records. No partial report will be shared.');};
  try{
   const files=await createReportFiles();cleanup=files.cleanup;
   if(kind==='tmh9'){
    await files.write(report,csv([['Asset ID','Draft ID','Observed date','Surface','Start km','End km','Ratings recorded','Evidence count','Status','Captured at','Notice']]));const ids=new Set<string>();let offset=0;
    for(;;){if(controller.signal.aborted)throw new Error('Export cancelled.');const rows=await api.exportCapturePage(token,'TMH9_VISUAL_DRAFT',offset,controller.signal);const lines=rows.map(row=>{if(ids.has(String(row.id)))throw new Error('Assessment pagination changed. Retry the export.');ids.add(String(row.id));const p=row.payload as RecordData;return [row.asset_id,row.id,p.observedAt,p.surface,p.startKm??'',p.endKm??'',Array.isArray(p.ratings)?p.ratings.length:0,Array.isArray(row.evidence_ids)?row.evidence_ids.length:0,row.status,row.captured_at,'DRAFT ONLY - NOT AN OFFICIAL VCI/VGI OR ENGINEERING APPROVAL'];});await files.write(report,plain(lines),true);offset+=rows.length;if(mounted.current)setMessage(offset+' saved TMH 9 drafts read.');if(rows.length<200)break;}
   }else if(kind==='issues'){
    const rows=await api.issues(token,controller.signal,1000);await files.write(report,csv([['Type','Road ID','Severity','Status','Opened by','Created at','Details','Resolution'],...rows.map(row=>[row.type,row.asset_tag,row.severity,row.status,row.opened_by_name,row.created_at,JSON.stringify(row.details),row.resolution])]));
   }else{
    if(kind==='network')await files.write(report,csv([[...NETWORK_DISPLAY_COLUMNS]]));
    if(kind==='structures')await files.write(report,csv([['Asset ID','Name','Type','Surface','Reference','Class','Department','Ward','Location','Authority','Start km','End km','Verification','Condition','Last GPS latitude','Last GPS longitude','Carrying value']]));
    if(kind==='verification')await files.write(report,csv([['Asset ID','Name','Type','Verification status','Stored confidence','Location','Responsible authority','Evidence state']]));
    if(kind==='geojson')await files.write(report,'{"type":"FeatureCollection","features":[');
    const spools:string[]=[];const counts=new Map<string,number>();let featureCount=0,roads=0,withoutGeometry=0;
    const verified=await completeRegister(offset=>api.exportAssetPage(token,offset,controller.signal),async rows=>{
     if(kind==='network')await files.write(report,plain(rows.filter(row=>row.capture_profile==='road-linear').map(raw=>{const asset=exportAsset(raw);return networkDisplayRow(asset,roadForRrams(asset));})),true);
     if(kind==='structures')await files.write(report,plain(rows.filter(row=>row.capture_profile==='civil-structure').map(raw=>{const a=exportAsset(raw),m=a.domainMetadata as RecordData;return [a.tag,a.name,a.profile,m.roadSurface,a.serial,a.cls,a.dept,m.ward,a.location,a.custodian,m.startKm??'',m.endKm??'',a.state,a.condition,a.lat??'',a.lon??'',a.value??''];})),true);
     if(kind==='verification')await files.write(report,plain(rows.map(raw=>{const a=exportAsset(raw);return [a.tag,a.name,a.profile,a.state,a.confidence??'',a.location,a.custodian,a.state==='Verified'?'Review evidence manifest':'Verification pending'];})),true);
     if(kind==='geojson'){const features=rows.map(raw=>{const feature=registerFeature(raw);if(!feature.geometry)withoutGeometry++;return feature;});if(features.length){await files.write(report,(featureCount?',':'')+features.map(feature=>JSON.stringify(feature)).join(','),true);featureCount+=features.length;}}
     if(kind==='rrams'){const values=rows.filter(row=>row.capture_profile==='road-linear').map(raw=>{const a=exportAsset(raw),check=roadForRrams(a);const id=String(check.row.id||'');if(id)counts.set(id,(counts.get(id)||0)+1);roads++;return {tag:a.tag,name:a.name,...check};});if(values.length){const name='source-page-'+spools.length+'.json';spools.push(name);await files.write(name,JSON.stringify(values));}}
    },progress,controller.signal);
    if(kind==='geojson')await files.write(report,'],"metadata":'+JSON.stringify({generatedAt:new Date().toISOString(),records:featureCount,withoutGeometry,source:'Authorised paginated register; no geometry is estimated.'})+'}',true);
    if(kind==='audit'){const rows=(await api.auditEvents(token,controller.signal)).filter(row=>verified.ids.has(String(row.asset_id||'')));await files.write(report,csv([['Asset ID','Event','Time','Actor ID','Audit hash','Previous hash'],...rows.map(row=>[row.asset_id,row.event_type,row.occurred_at,row.actor_id,row.event_hash,row.prev_hash])]));}
    if(kind==='rrams'){
     const archive:string[]=[];let valid=0,held=0;const streams={ready:{header:[...RRAMS_CSV_COLUMNS],rows:[] as unknown[][],bytes:0,part:0},issues:{header:['Original road ID','Asset V tag','Road name','Reasons not imported'],rows:[] as unknown[][],bytes:0,part:0}};
     async function flush(type:keyof typeof streams){const stream=streams[type];if(!stream.rows.length)return;const name=(type==='ready'?'rrams-road-import':'rrams-validation-issues')+'-'+String(++stream.part).padStart(3,'0')+'.csv';await files.write(name,formatCsv([stream.header,...stream.rows],{spreadsheetSafe:type==='issues'}));archive.push(name);stream.rows=[];stream.bytes=0;}
     async function add(type:keyof typeof streams,row:unknown[]){const stream=streams[type];const size=encoder.encode(plain([row],type==='issues')).length;if(size>8500000)throw new Error('A single row exceeds the safe handoff file limit.');if(stream.rows.length>=5000||stream.bytes+size>8800000)await flush(type);stream.rows.push(row);stream.bytes+=size;}
     for(const spool of spools){if(controller.signal.aborted)throw new Error('Export cancelled.');const values=JSON.parse(new TextDecoder().decode(await files.read(spool))) as {tag:string;name:string;row:RecordData;issues:string[]}[];for(const value of values){const id=String(value.row.id||'');if(id&&counts.get(id)!==1)value.issues.push('Duplicate original RRAMS road ID; all duplicates held for correction.');if(value.issues.length){held++;await add('issues',[id,value.tag,value.name,value.issues.join('; ')]);}else{valid++;await add('ready',RRAMS_CSV_COLUMNS.map(column=>column==='geometry'?(value.row.geometry?JSON.stringify(value.row.geometry):''):value.row[column]??''));}}}
     await flush('ready');await flush('issues');if(valid+held!==roads)throw new Error('Handoff row accounting failed.');const manifest={format:'ASSETV_RRAMS_ROAD_CSV_HANDOFF_V1',exportedAt:new Date().toISOString(),source:'Asset V Roads',totalRoads:roads,rramsCsvReady:valid,heldForCorrection:held,files:archive.filter(name=>name.startsWith('rrams-road-import')),exceptions:archive.filter(name=>name.startsWith('rrams-validation')),warning:'RRAMS owns the official register. CSV adds NEW road IDs only. No index, approval, measurements or geometry were invented.'};await files.write('manifest.json',JSON.stringify(manifest,null,2));archive.push('manifest.json');await files.zip(report,archive);
    }
   }
   if(controller.signal.aborted||!mounted.current)throw new Error('Export cancelled.');setMessage('All requested pages and record counts verified. Preparing the completed file for sharing.');await files.share(report,kind==='rrams'?'application/zip':kind==='geojson'?'application/geo+json':'text/csv');if(mounted.current)setMessage('Completed '+labels[kind]+'.');
  }catch(error){if(mounted.current)setMessage(error instanceof Error?error.message:'Report failed. No partial file was offered.');}finally{try{await cleanup();}catch{}current.current=null;if(mounted.current)setBusy(false);}
 }
 const confirm=(kind:Kind)=>Alert.alert('Generate '+displayLabels[kind]+'?','This reads authorised records and prepares a file for sharing. It does not approve, import or send records to RRAMS.',[{text:'Cancel',style:'cancel'},{text:'Generate',onPress:()=>{void generate(kind);}}]);
 const entries=website?['network','verification','structures','tmh9','audit','issues'] as Kind[]:[...(only||Object.keys(labels) as Kind[])];
 return <Card title={website?"Field report library":"Website field report library"}><Text>{website?"Field and verification reports from the records captured here.":"Complete register exports are explicit operations and may take several minutes. They stream pages to temporary files. Repeated/changed pages fail rather than silently producing a partial register. Issues/audit reports retain their labelled server limits."}</Text><View style={{flexDirection:website?'row':'column',flexWrap:website?'wrap':'nowrap',gap:10}}>{entries.map(kind=>website?<Pressable key={kind} accessibilityRole="button" accessibilityState={{disabled:busy}} disabled={busy} onPress={()=>kind==='audit'?router.push('/reports?section=audit'):confirm(kind)} style={{flexGrow:1,flexBasis:width>1300?'30%':'45%',borderWidth:1,borderColor:'#dce9ed',backgroundColor:'#f8fbfd',flexDirection:'row',alignItems:'center',gap:12,paddingVertical:18,paddingHorizontal:14,minHeight:73,borderRadius:10,opacity:busy?.45:1}}><WebsiteIcon name="file" size={18}/><Text style={{flex:1,color:'#1c465b',fontWeight:'700',fontSize:12}}>{kind==='audit'?'Audit evidence pack':displayLabels[kind]}</Text><Text style={{color:'#058ca4',fontSize:17}}>{'\u2197'}</Text></Pressable>:<Action key={kind} label={displayLabels[kind]} disabled={busy} onPress={()=>confirm(kind)}/>)}</View>{busy&&<Action label="Cancel report generation" onPress={()=>current.current?.abort()}/>}<Text accessibilityLiveRegion="polite" style={styles.body}>{message}</Text></Card>;

}
