import {useCallback,useMemo,useState} from 'react';
import {Link} from 'expo-router';
import {Pressable,Text,TextInput,View} from 'react-native';
import {Action,Card,styles} from './components';
import {api} from './session';
import {useRemote} from './use-remote';
import type {Asset360} from './api';
import type {RecordData} from './workspace-api';
import type {LinkedCapture} from './linked-road-records';
import {assessmentAttribution} from './vendor/assessment-attribution.mjs';
import {groupAsset360Records} from './vendor/asset360-linked-core.mjs';
import {readOnlyRoadReference,tmh9FieldValueRows,photoReferenceRows} from './vendor/tmh9-complete-record.mjs';
import {captureFields,trafficClasses} from './assessment-fields';
import {date,text} from './asset360-format';
import {asset360TrafficObservations} from './vendor/asset360-traffic-core.mjs';
const names:Record<string,string>={ROAD_STATUS_REASSESSMENT:'Road status re-assessments',ROAD_SURFACE_REASSESSMENT:'Surface re-assessments',TMH9_VISUAL_DRAFT:'Assessment history',ROAD_SIGN:'Road signs',TRAFFIC_COUNT:'Traffic observations',TMH19_STRUCTURE_INSPECTION:'TMH 19 inspections',STRUCTURES:'Linked structures'};
function Fields({rows}:{rows:{label:string;value:unknown}[]}){return <View style={{gap:10}}>{rows.map((row,index)=><View key={index} style={{borderBottomWidth:1,borderBottomColor:'#e2eeeb',paddingBottom:8,gap:4}}><Text style={{color:'#596f79',fontSize:12}}>{row.label}</Text><Text selectable style={styles.body}>{text(row.value)}</Text></View>)}</View>;}
export function SavedAssessmentDetails({record,asset,review,reviewAvailable}:{record:LinkedCapture;asset:Asset360;review?:RecordData|null;reviewAvailable:boolean}){
 const p=record.payload,attribution=assessmentAttribution(record),road=readOnlyRoadReference({name:asset.name,tag:asset.asset_tag,domainMetadata:asset.domain_metadata},p);
 const official=review?.decision==='Approved'&&review.official===true&&(typeof review.index_value==='number'||typeof review.index_value==='string'&&!!review.index_value.trim())&&Number.isFinite(Number(review.index_value));
 const values=tmh9FieldValueRows(p);
 return <View style={{gap:16}}><Fields rows={[
  {label:'Permanent assessment reference',value:attribution.assessmentReference},
  {label:'Assessed by (registered account)',value:attribution.assessorDisplay},
  {label:'Authenticated assessor ID',value:attribution.assessorUserId},
  {label:'Observed',value:p.observedAt},{label:'Submitted',value:date(attribution.capturedAt)},
  {label:'Server record created',value:date(attribution.savedAt)},
  {label:'Surface',value:p.surfaceSubtype||p.surface},{label:'Start chainage (km)',value:p.startKm},{label:'End chainage (km)',value:p.endKm},
  {label:'Capture / sync status',value:record.status},
  {label:'Independent engineering decision',value:reviewAvailable?review?.decision||'No decision returned':'Unavailable'},
  {label:'Official VCI / VGI',value:official?text(review?.index_type,'VCI / VGI')+' · '+text(review?.index_value):reviewAvailable?'No official result returned for this assessment':'Review unavailable; no official result assumed'},
  {label:'Factual notes',value:p.notes}
 ]}/><Text style={styles.cardTitle}>{road.source}</Text><Fields rows={road.rows}/>
 {[...new Set(values.map(row=>row.group))].map(group=><View key={group} style={{gap:10}}><Text style={styles.cardTitle}>{group}</Text><Fields rows={values.filter(row=>row.group===group)}/></View>)}
 <Text style={styles.cardTitle}>Photographic evidence references</Text><Fields rows={photoReferenceRows(record)}/>
 <Text>Original photographs are available under Asset actions. A capture receipt is separate from engineering approval.</Text>
 </View>;
}
function CaptureDetails({record}:{record:LinkedCapture}){
 const p=record.payload,attribution=assessmentAttribution(record);
 const counts=p.counts&&typeof p.counts==='object'&&!Array.isArray(p.counts)?p.counts as RecordData:{};
 const position=p.position&&typeof p.position==='object'&&!Array.isArray(p.position)?p.position as RecordData:{};
 const definitions=record.capture_type==='TRAFFIC_COUNT'?captureFields.TRAFFIC_COUNT:record.capture_type==='ROAD_SIGN'?captureFields.ROAD_SIGN:captureFields.TMH19_STRUCTURE_INSPECTION;
 return <Fields rows={[
  {label:'Capture reference',value:record.id},{label:'Registered account',value:attribution.assessorDisplay},{label:'Authenticated assessor ID',value:attribution.assessorUserId},
  {label:'Capture / sync status',value:record.status},
  ...definitions.map(field=>({label:['counter','inspector'].includes(field.key)?'Field-entered '+field.label:field.label,value:field.key.startsWith('count_')?counts[field.key.slice(6)]:p[field.key]})),
  ...(record.capture_type==='TRAFFIC_COUNT'?trafficClasses.filter(([key])=>!definitions.some(field=>field.key==='count_'+key)).map(([key,label])=>({label,value:counts[key]})):[]),
  {label:'Observed latitude',value:p.latitude??position.latitude},{label:'Observed longitude',value:p.longitude??position.longitude},{label:'GPS accuracy (m)',value:position.accuracyM},{label:'GPS captured',value:position.capturedAt},{label:'GPS source',value:position.source},{label:'Factual notes',value:p.notes},
  {label:'Original evidence references',value:Array.isArray(record.evidence_ids)?record.evidence_ids.length:'Not recorded'}
 ]}/>;
}
function Structures({asset,token}:{asset:Asset360;token:string}){
 const [offset,setOffset]=useState(0);
 const load=useCallback((signal:AbortSignal)=>api.relatedStructures(token,asset.id,asset.asset_tag,offset,signal),[token,asset.id,asset.asset_tag,offset]);
 const result=useRemote('related-structures:'+asset.id+':'+offset,token,load);
 return <View style={{gap:12}}><Action variant="secondary" label="Refresh linked structures" onPress={result.retry}/>
 {result.loading&&<Text>Loading selected-road structures...</Text>}{result.error&&<Text accessibilityRole="alert" style={styles.error}>{result.error}</Text>}
 {result.data&&<><Text>{result.data.total===null?'The service returned a partial structure list.':result.data.total+' registered structures linked to this road.'}</Text>
 {result.data.items.map(item=><Card key={String(item.id)} title={String(item.name)}><Text>{String(item.asset_tag)}</Text><Fields rows={[
  {label:'Structure type',value:item.domain_metadata.structureType},{label:'Observed condition',value:item.condition},{label:'Verification',value:item.verification_status},
  {label:'Spans',value:item.domain_metadata.spans},{label:'Length (m)',value:item.domain_metadata.lengthM},{label:'Width (m)',value:item.domain_metadata.widthM}
 ]}/><Link href={{pathname:'/road/[id]',params:{id:String(item.id)}}} style={styles.link}>View structure and TMH 19 history</Link></Card>)}
 {result.data.truncated&&<Text>The server has capped this result; additional linked structures may exist.</Text>}
 <View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}><Action variant="secondary" label="Previous structures" disabled={!offset||result.loading} onPress={()=>setOffset(value=>Math.max(0,value-25))}/><Action variant="secondary" label="Next structures" disabled={!result.data.hasNext||result.loading} onPress={()=>setOffset(value=>value+25)}/></View>
 </>}
 {!result.data&&offset>0&&<Action variant="secondary" label="Previous structures" disabled={result.loading} onPress={()=>setOffset(value=>Math.max(0,value-25))}/>}
 </View>;
}
function TrafficSources({asset,records,available,loading}:{asset:Asset360;records:LinkedCapture[];available:boolean;loading:boolean}){
 const [limit,setLimit]=useState(10);
 const observations=asset360TrafficObservations(asset.id,{cdmItem:{id:asset.id,domainMetadata:asset.domain_metadata},captures:records});
 return <View style={{gap:12}}><Text style={styles.cardTitle}>Recorded traffic source observations</Text><Text>Historical source counts and loaded field observations remain separate. No AADT or expanded daily traffic is inferred.</Text>
 {loading&&<Text>Loading field traffic observations...</Text>}
 {!available&&!loading&&<Text>Field observations could not be loaded. Any historical source observations below remain available.</Text>}
 {!observations.length&&!loading&&<Text>No traffic observations were returned by the available sources. This does not mean zero traffic.</Text>}
 {observations.slice(0,limit).map((observation,index)=><View key={index} style={{padding:14,borderWidth:1,borderColor:'#dce8e9',borderRadius:10,gap:10}}><Text style={styles.cardTitle}>{observation.type}</Text><Fields rows={[
  {label:'Count date',value:observation.date},{label:'Observed count total (not AADT)',value:observation.total},
  {label:'Duration (hours)',value:observation.hours},{label:'Direction',value:observation.direction},{label:'Method',value:observation.method},{label:'Station',value:observation.station},{label:'Source',value:observation.source},
  ...observation.classes.map(row=>({label:row.label,value:row.amount})),...observation.issues.map(value=>({label:'Source quality flag',value}))
 ]}/></View>)}
 {observations.length>limit&&<Action variant="secondary" label="Show more source observations" onPress={()=>setLimit(value=>value+10)}/>}
 </View>;
}
function Captures({asset,token,kind}:{asset:Asset360;token:string;kind:string}){
 const [offset,setOffset]=useState(0),[query,setQuery]=useState(''),[expanded,setExpanded]=useState('');
 const load=useCallback((signal:AbortSignal)=>api.linkedCapturePage(token,asset.id,kind,offset,signal),[token,asset.id,kind,offset]);
 const result=useRemote('selected-captures:'+asset.id+':'+kind+':'+offset,token,load);
 const reviewLoad=useCallback((signal:AbortSignal)=>api.roadReviews(token,asset.id,signal),[token,asset.id]);
 const reviews=useRemote('selected-road-decisions:'+asset.id,kind==='TMH9_VISUAL_DRAFT'?token:'',reviewLoad);
 const records=useMemo(()=>kind==='TMH9_VISUAL_DRAFT'?groupAsset360Records(asset.id,result.data?.items||[],reviews.data||[]).assessments:(result.data?.items||[]).map(item=>({...item,review:null})),[kind,asset.id,result.data,reviews.data]);
 const matching=records.filter(record=>[record.id,record.captured_at,record.status,record.payload.observedAt,record.payload.surfaceSubtype,record.payload.surface,assessmentAttribution(record).assessorDisplay].some(value=>String(value||'').toLowerCase().includes(query.trim().toLowerCase())));
 return <View style={{gap:12}}><View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}><Action variant="secondary" label="Refresh saved records" onPress={()=>{result.retry();reviews.retry();}}/><Link href={{pathname:'/assessments',params:{assetId:asset.id}}} style={styles.link}>Saved records and permitted amendments</Link></View>
 {kind==='TRAFFIC_COUNT'&&<TrafficSources asset={asset} records={result.data?.items||[]} available={!!result.data} loading={result.loading||!result.error&&!result.data}/>}
 <TextInput accessibilityLabel="Filter selected-road records on this page" placeholder="Filter this page by reference, date, status or assessor" style={styles.input} value={query} onChangeText={setQuery} maxLength={100}/>
 {result.loading&&<Text>Loading selected-road records...</Text>}{result.error&&<Text accessibilityRole="alert" style={styles.error}>{result.error}</Text>}
 {kind==='TMH9_VISUAL_DRAFT'&&reviews.error&&<Text>Engineering decisions could not be loaded. No official result is assumed.</Text>}
 {result.data&&<>
 {!result.data.items.length&&<Text>No {names[kind].toLowerCase()} records were returned on this page.</Text>}
 {!!result.data.items.length&&!matching.length&&<Text>No loaded records match this page filter.</Text>}
 {matching.map(record=>{const attribution=assessmentAttribution(record),open=expanded===record.id;return <View key={record.id} style={{borderWidth:1,borderColor:'#dce8e9',borderRadius:12,padding:16,gap:12}}>
 <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>setExpanded(open?'':record.id)} style={{minHeight:48,gap:8}}><Text style={styles.cardTitle}>{kind==='TMH9_VISUAL_DRAFT'?'TMH 9 assessment':kind==='ROAD_SIGN'?text(record.payload.signCode,'Road sign survey'):kind==='TRAFFIC_COUNT'?'Traffic count observation':'TMH 19 inspection'} {open?'−':'+'}</Text><Text>{date(record.payload.observedAt||record.payload.surveyedAt||record.payload.inspectedAt||record.captured_at)} · {text(record.status)}</Text><Text>Recorded by: {attribution.assessorDisplay}</Text></Pressable>
 {open&&(kind==='TMH9_VISUAL_DRAFT'?<SavedAssessmentDetails record={record} asset={asset} review={record.review} reviewAvailable={!!reviews.data}/>:<CaptureDetails record={record}/>)}
 </View>;})}
 <Text>Page {offset/25+1}; {result.data.items.length} returned records. Total history is not supplied by this endpoint.</Text>
 <View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}><Action variant="secondary" label="Previous records" disabled={!offset||result.loading} onPress={()=>{setOffset(value=>Math.max(0,value-25));setExpanded('');}}/><Action variant="secondary" label="Next records" disabled={!result.data.hasNext||result.loading} onPress={()=>{setOffset(value=>value+25);setExpanded('');}}/></View>
 </>}
 {!result.data&&offset>0&&<Action variant="secondary" label="Previous records" disabled={result.loading} onPress={()=>{setOffset(value=>Math.max(0,value-25));setExpanded('');}}/>}
 </View>;
}
export function Asset360LinkedRecords({asset,token}:{asset:Asset360;token:string}){
 const structure=asset.capture_profile==='civil-structure';
 const [kind,setKind]=useState(structure?'TMH19_STRUCTURE_INSPECTION':'TMH9_VISUAL_DRAFT');
 const kinds=structure?['TMH19_STRUCTURE_INSPECTION']:['TMH9_VISUAL_DRAFT','ROAD_SIGN','TRAFFIC_COUNT','ROAD_STATUS_REASSESSMENT','ROAD_SURFACE_REASSESSMENT','STRUCTURES'];
 return <Card title={structure?'Structure inspection history':'Road assessment history and linked records'}><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{kinds.map(value=><Pressable key={value} accessibilityRole="tab" accessibilityState={{selected:kind===value}} onPress={()=>setKind(value)} style={{padding:12,minHeight:44,borderRadius:9,borderWidth:1,borderColor:'#c3d9df',backgroundColor:kind===value?'#096e75':'#fff'}}><Text style={{color:kind===value?'#fff':'#096e75'}}>{names[value]}</Text></Pressable>)}</View>
 {kind==='STRUCTURES'?<Structures key={token+asset.id} asset={asset} token={token}/>:<Captures key={token+asset.id+kind} asset={asset} token={token} kind={kind}/>}
 </Card>;
}
