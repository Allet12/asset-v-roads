import {useCallback} from 'react';
import {Text,View} from 'react-native';
import {Action,Card,styles} from './components';
import {api,useSession} from './session';
import {useRemote} from './use-remote';
import {LoadState,OperationNotice,useOperation} from './workspace-ui';
import {isAdmin} from './workspace-api';
import {can} from './workflows';
import {AppAlert} from './app-alert';
export function IntegrationDeliveries(){
 const {session,preview}=useSession(),token=session?.sessionToken||'',op=useOperation();
 const load=useCallback((signal:AbortSignal)=>api.integrationDeliveries(token,signal),[token]),remote=useRemote('integration-deliveries',session&&isAdmin(session.user.role)?token:'',load);
 const allowed=!!session&&!preview&&isAdmin(session.user.role)&&can(session.user,'admin.integrations');
 return <Card title="Delivery queue"><LoadState {...remote}/>{remote.data&&<><View style={{flexDirection:'row',flexWrap:'wrap',gap:24}}>{[['Waiting',['Pending','Delivering']],['Failed',['Failed']],['Dead letter',['DeadLetter']],['Delivered',['Delivered']]].map(([label,statuses])=><View key={String(label)}><Text>{label}</Text><Text style={{fontSize:24,fontWeight:'800',color:'#093b43'}}>{remote.data!.filter(row=>(statuses as string[]).includes(String(row.status))).length}</Text></View>)}</View>{remote.data.slice(0,40).map(item=><View key={String(item.id)} style={{gap:8,paddingVertical:12,borderBottomWidth:1,borderBottomColor:'#dce8e9'}}><Text style={{fontWeight:'700'}}>{String(item.destination||'Integration delivery')}</Text><Text>{String(item.status)} · attempt {Number(item.attempt_count||0)}</Text>{!!item.last_error&&<Text style={styles.error}>{String(item.last_error).slice(0,120)}</Text>}{allowed&&['Failed','DeadLetter'].includes(String(item.status))&&<Action label="Retry" disabled={op.busy||op.uncertain} onPress={()=>AppAlert.alert('Retry delivery?','Delivery will be requeued for the automatic worker.',[{text:'Cancel',style:'cancel'},{text:'Retry',onPress:()=>{void op.run(()=>api.retryIntegrationDelivery(token,item),'Delivery requeued · automatic worker will retry it',remote.retry);}}])}/>}</View>)}{!remote.data.length&&<Text>No integration deliveries recorded.</Text>}</>}<OperationNotice operation={op}/></Card>;
}
