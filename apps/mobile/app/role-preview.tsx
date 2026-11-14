import {useCallback} from 'react';
import {Text} from 'react-native';
import {Action,Card,Page} from '../src/components';
import {api,useSession} from '../src/session';
import {useRemote} from '../src/use-remote';
import {setRolePreview} from '../src/preview-policy';
import {isAdmin} from '../src/workspace-api';
import {WorkspaceBack,LoadState} from '../src/workspace-ui';
export default function RolePreview(){const {session,actualUser}=useSession();const token=session?.sessionToken||'';const allowed=isAdmin(actualUser?.role||'');const load=useCallback((signal:AbortSignal)=>api.adminRoles(token,signal),[token]);const remote=useRemote('role-preview',allowed?token:'',load);return <Page title="View as role" description="Preview navigation and field controls without changing a staff account." notice="Read-only preview; not permission acceptance or impersonation"><WorkspaceBack/>{!allowed?<Text>Only an administrator can start role preview.</Text>:<><LoadState {...remote}/>{remote.data?.filter(role=>role.active).map(role=><Card key={String(role.id)} title={String(role.name)}><Text>{String(role.description||'')}</Text><Action label="Start read-only preview" onPress={()=>setRolePreview({name:String(role.name),permissions:Array.isArray(role.permissions)?role.permissions as string[]:[]})}/></Card>)}<Action label="Restore actual account view" onPress={()=>setRolePreview(null)}/></>}</Page>;}
