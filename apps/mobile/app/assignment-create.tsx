import { AppAlert as Alert } from '../src/app-alert';
﻿import { useCallback, useState } from 'react';
import { Text, TextInput } from 'react-native';
import { Action, Card, Page, styles } from '../src/components';
import { api, useSession } from '../src/session';
import { useRemote } from '../src/use-remote';
import { isAdmin } from '../src/workspace-api';
import { LoadState, OperationNotice, useOperation, WorkspaceBack } from '../src/workspace-ui';
export default function AssignmentCreate(){
 const {session,selectedRoad}=useSession();const token=session?.sessionToken||'';const allowed=isAdmin(session?.user.role||'');const [assignee,setAssignee]=useState('');const [due,setDue]=useState('');const [notes,setNotes]=useState('');const op=useOperation();
 const load=useCallback((signal:AbortSignal)=>api.adminUsers(token,signal),[token]);const remote=useRemote('assignable-people',allowed?token:'',load);
 const dateOk=!due||/^\d{4}-\d{2}-\d{2}$/.test(due)&&Number.isFinite(Date.parse(due))&&new Date(due).toISOString().slice(0,10)===due;
 return <Page title="Assign road fieldwork" description="Schedule a road for a field verifier or asset manager." notice="Administrator-only scheduling; one open assignment per road"><WorkspaceBack/>{!allowed?<Text>Your role cannot create assignments.</Text>:<>
 <Text>{selectedRoad?selectedRoad.asset_tag+' - '+selectedRoad.name:'Select a road from Roads first.'}</Text><LoadState {...remote}/>
 {remote.data?.filter(user=>user.active&&['Field Verifier','Asset Manager'].includes(String(user.role))).map(user=><Action key={String(user.id)} label={(assignee===user.id?'Selected: ':'')+user.display_name+' - '+user.role} disabled={op.busy||op.uncertain} onPress={()=>setAssignee(String(user.id))}/>)}
 <TextInput accessibilityLabel="Assignment due date" placeholder="Due date YYYY-MM-DD (optional)" style={styles.input} value={due} onChangeText={setDue} maxLength={10}/><TextInput accessibilityLabel="Assignment notes" placeholder="Assignment notes (optional)" style={styles.input} value={notes} onChangeText={setNotes} multiline maxLength={500}/>
 <Action label="Assign selected road" disabled={!assignee||!dateOk||selectedRoad?.capture_profile!=='road-linear'||op.busy||op.uncertain} onPress={()=>Alert.alert('Create field assignment?','This schedules work without approving an assessment.',[{text:'Cancel',style:'cancel'},{text:'Assign',onPress:()=>{void op.run(()=>api.createAssignment(token,{assetId:selectedRoad!.id,assigneeId:assignee,dueAt:due||null,notes}),'Field assignment created.');}}])}/><OperationNotice operation={op}/>
 </>}</Page>;
}
