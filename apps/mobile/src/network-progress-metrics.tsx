import {useCallback} from 'react';
import {Text,View} from 'react-native';
import {api,useSession} from './session';
import {useRemote} from './use-remote';
import type {RecordData} from './workspace-api';
export function NetworkProgressMetrics({features}:{features:RecordData[]}){
 const {session}=useSession(),token=session?.sessionToken||'';
 const load=useCallback((signal:AbortSignal)=>api.myAssessedSummary(token,signal),[token]);
 const remote=useRemote('my-assessed-summary',token,load);
 const assessed=features.filter(row=>row.assessmentProgress==='assessed').length,remaining=features.filter(row=>row.assessmentProgress==='not_assessed').length,known=assessed+remaining;
 const km=remote.data?new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}).format(remote.data.totalKm)+' km':'—';
 return <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{[['My assessed distance',km],['Assessed · loaded',features.length?String(assessed):'—'],['Needs assessment · loaded',features.length?String(remaining):'—'],['Assessed share · loaded',known===features.length&&known?Math.round(assessed/known*100)+'%':'—']].map(([label,value])=><View key={label} style={{flexGrow:1,flexBasis:120,padding:10,borderWidth:1,borderColor:'#dce8e9',borderRadius:8}}><Text style={{fontSize:11,color:'#617b93'}}>{label}</Text><Text style={{fontSize:20,fontWeight:'800',color:'#093b43'}}>{value}</Text></View>)}</View>;
}
