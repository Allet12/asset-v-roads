import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { Action, Card, Page } from '../src/components';
import { api, useSession } from '../src/session';
import { useRemote } from '../src/use-remote';
import { LoadState, OperationNotice, useOperation, WorkspaceBack } from '../src/workspace-ui';
const names:Record<string,string>={stats:'Key figures',overview:'Operational overview',map:'Road map',surface:'Network by surface',proclamation:'Proclamation status',activity:'Recent activity',assurance:'Engineering assurance',quick:'Quick actions'};
export default function Preferences(){
 const {session}=useSession();const token=session?.sessionToken||'';const [changes,setChanges]=useState<{id:string;visible:boolean}[]>();const op=useOperation();
 const load=useCallback((signal:AbortSignal)=>api.preferences(token,signal),[token]);const remote=useRemote('dashboard-preferences',token,load);
 const dashboard=remote.data?.dashboard as {widgets?:{id:string;visible:boolean}[]}|undefined;
 const widgets=changes||dashboard?.widgets||Object.keys(names).map(id=>({id,visible:true}));
 return <Page title="Dashboard preferences" description="Choose the website dashboard sections visible to your account." notice="Account preferences are saved on the server"><WorkspaceBack/><LoadState {...remote}/><Card title="Dashboard sections"><Text>These preferences are shared with the website. Mobile uses its compact operational overview.</Text>{widgets.map((widget,index)=><Card key={widget.id} title={names[widget.id]||widget.id}><Action label={widget.visible?'Visible - hide':'Hidden - show'} disabled={op.busy||op.uncertain} onPress={()=>setChanges(widgets.map(row=>row.id===widget.id?{...row,visible:!row.visible}:row))}/><Action label="Move up" disabled={!index||op.busy||op.uncertain} onPress={()=>{const next=[...widgets];[next[index-1],next[index]]=[next[index],next[index-1]];setChanges(next);}}/></Card>)}<Action label="Save preferences" disabled={!changes||op.busy||op.uncertain||remote.loading||!!remote.error} onPress={()=>{void op.run(()=>api.savePreferences(token,widgets),'Dashboard preferences saved.');}}/><OperationNotice operation={op}/></Card></Page>;
}
