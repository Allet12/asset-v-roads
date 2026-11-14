import { useCallback } from 'react';
import { Text } from 'react-native';
import { Action, Card, Page } from '../src/components';
import { api, useSession } from '../src/session';
import { useRemote } from '../src/use-remote';
import { LoadState, OperationNotice, useOperation, WorkspaceBack } from '../src/workspace-ui';
export default function Notifications(){
 const {session}=useSession();const token=session?.sessionToken||'';
 const load=useCallback((signal:AbortSignal)=>api.notifications(token,signal),[token]);const remote=useRemote('notifications',token,load);const op=useOperation();
 return <Page title="Notifications" description="Messages addressed to you and shared workspace messages." notice="Latest 100 server notifications"><WorkspaceBack/><LoadState {...remote}/><OperationNotice operation={op}/>
 {remote.data?.map(item=><Card key={String(item.id)+':'+item.read_at} title={String(item.title)}><Text>{String(item.body)}</Text><Text>{String(item.created_at)} · {item.read_at?'Read':'Unread'}</Text>{!item.read_at&&<Action label="Mark read" disabled={op.busy||op.uncertain} onPress={()=>{void op.run(()=>api.markNotification(token,String(item.id)),'Notification marked read.',remote.retry);}}/>}</Card>)}
 {!remote.loading&&!remote.error&&!remote.data?.length&&<Text>No notifications.</Text>}
 </Page>;
}
