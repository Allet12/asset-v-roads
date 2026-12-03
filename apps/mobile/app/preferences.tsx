import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { Action, Card, Page } from '../src/components';
import { api, useSession } from '../src/session';
import { useRemote } from '../src/use-remote';
import { LoadState, OperationNotice, useOperation, WorkspaceBack } from '../src/workspace-ui';
import {dashboardWidgets,normaliseDashboard} from '../src/dashboard-layout';
import {primeRemote} from '../src/remote-cache';
const names:Record<string,string>=Object.fromEntries(dashboardWidgets.map(row=>[row.id,row.label]));
export default function Preferences(){
 const {session}=useSession();const token=session?.sessionToken||'';const [changes,setChanges]=useState<{id:string;visible:boolean}[]>();const op=useOperation();
 const load=useCallback((signal:AbortSignal)=>api.preferences(token,signal),[token]);const remote=useRemote('dashboard-preferences',token,load);
 const dashboard=remote.data?.dashboard as {widgets?:{id:string;visible:boolean}[]}|undefined;
 const widgets=changes||normaliseDashboard(dashboard);
 return <Page title="Customise dashboard" description="Choose which sections show on Road Operations, and their order."><WorkspaceBack/><LoadState {...remote}/><Card title="Dashboard sections"><Text>Choose which sections show on Road Operations, and their order.</Text>{widgets.map((widget,index)=><Card key={widget.id} title={names[widget.id]||widget.id}><Action label={widget.visible?'Visible - hide':'Hidden - show'} disabled={op.busy||op.uncertain} onPress={()=>setChanges(widgets.map(row=>row.id===widget.id?{...row,visible:!row.visible}:row))}/><Action label="Up" disabled={!index||op.busy||op.uncertain} onPress={()=>{const next=[...widgets];[next[index-1],next[index]]=[next[index],next[index-1]];setChanges(next);}}/><Action label="Down" disabled={index===widgets.length-1||op.busy||op.uncertain} onPress={()=>{const next=[...widgets];[next[index],next[index+1]]=[next[index+1],next[index]];setChanges(next);}}/></Card>)}<Action label="Reset to default" disabled={op.busy||op.uncertain} onPress={()=>setChanges(normaliseDashboard(null))}/><Action label="Save" disabled={!changes||op.busy||op.uncertain||remote.loading||!!remote.error} onPress={()=>{void op.run(async()=>{await api.savePreferences(token,widgets);primeRemote(token,'dashboard-preferences',{...remote.data,dashboard:{widgets}},Date.now());},'Dashboard saved to your account.');}}/><OperationNotice operation={op}/></Card></Page>;
}
