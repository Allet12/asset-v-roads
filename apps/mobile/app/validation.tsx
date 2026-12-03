import {useCallback} from 'react';
import {Text,View} from 'react-native';
import {Link} from 'expo-router';
import {Action,Card,Page,styles} from '../src/components';
import {api,useSession} from '../src/session';
import {useRemote} from '../src/use-remote';
import {LoadState,OperationNotice,useOperation} from '../src/workspace-ui';
import {createReportFiles} from '../src/report-files';
import {MUNICIPAL_IMPORT_HEADER} from '../src/vendor/municipal-register-import-core.mjs';
function hasGps(row:{last_latitude?:number|null;last_longitude?:number|null;domain_metadata:Record<string,unknown>}){
 const meta=row.domain_metadata;const lat=row.last_latitude??meta.latitude,lng=row.last_longitude??meta.longitude;
 return typeof lat==='number'&&typeof lng==='number'&&Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180;
}
export default function Validation(){
 const {session}=useSession(),token=session?.sessionToken||'';
 const load=useCallback((signal:AbortSignal)=>api.roads(token,'',0,signal,{},100),[token]);
 const remote=useRemote('validation-register-page',token,load),op=useOperation(),rows=remote.data?.items;
 const missing=rows?.filter(row=>!hasGps(row)).length,unverified=rows?.filter(row=>row.verification_status!=='Verified').length;
 async function template(){const files=await createReportFiles();try{await files.write('municipal-road-register-template.csv','\ufeff'+MUNICIPAL_IMPORT_HEADER+'\r\n');await files.share('municipal-road-register-template.csv','text/csv');}finally{await files.cleanup();}}
 return <Page title="Road Data Validation" description="Controlled municipal road-register import, deduplication, reconciliation and approval"><Action label="Download CSV template" disabled={op.busy||op.uncertain} onPress={()=>{void op.run(template,'');}}/><OperationNotice operation={op}/><LoadState {...remote}/>
 <View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>{[['Assets on loaded page',rows?.length],['Missing coordinates',missing],['Unverified records',unverified],['Reconciliation activity','See history']].map(([label,value])=><View key={String(label)} style={{flexGrow:1,flexBasis:145,padding:16,borderRadius:12,backgroundColor:'#fff',borderWidth:1,borderColor:'#dce8e9',gap:12}}><Text>{label}</Text><Text style={{fontSize:24,fontWeight:'800',color:'#093b43'}}>{value??'Loading...'}</Text></View>)}</View>
 <Card title="Governed import pipeline"><View style={{flexDirection:'row',flexWrap:'wrap',gap:16}}>{['1. Upload','2. Validate','3. Reconcile duplicates','4. Independent approval','5. Apply / audit'].map(label=><Text key={label} style={{fontWeight:'700',color:'#008e92'}}>{label}</Text>)}</View><Text style={styles.body}>No imported source file may silently overwrite verified municipality records.</Text></Card>
 <Card title="Data quality alerts">{rows&&<><Text style={{fontWeight:'700'}}>{missing} records without observed GPS</Text><Link href="/network-map" style={styles.link}>Review in GIS mapping</Link><Text style={{fontWeight:'700'}}>{unverified} unverified loaded records</Text><Text style={styles.body}>Independent evidence review required</Text></>}</Card>
 <Card title="Municipality onboarding"><Text style={styles.body}>Import paved roads, gravel roads and related structures. Use schema checks, source provenance and an independent approver before applying edits.</Text><Link href="/network-map" style={styles.link}>Open GIS alignment</Link></Card></Page>;
}
