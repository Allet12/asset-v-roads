import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { Link } from 'expo-router';
import { Action, Card, Page, styles } from '../../src/components';
import { api, useSession } from '../../src/session';
import { useRemote } from '../../src/use-remote';
import { LoadState, RecordDetails } from '../../src/workspace-ui';
export default function Home(){
 const {session,notice}=useSession();const token=session?.sessionToken||'';
 const load=useCallback((signal:AbortSignal)=>api.dashboard(token,signal),[token]);const remote=useRemote('dashboard',token,load);
 return <Page title="Ready for the field" description={'Welcome, '+(session?.user.displayName||'fieldworker')+'.'} notice={notice||'Live workspace - field observations require review'}>
 <Card title="Your account"><Text>{session?.user.email}</Text><Text>Role: {session?.user.role}</Text></Card><LoadState {...remote}/>
 {remote.data&&<Card title="Operational progress"><RecordDetails record={{roadRegister:remote.data.counts,fieldObservations:remote.data.fieldProgress,openIssues:remote.data.openExceptions,pendingRequests:remote.data.pendingApprovals}}/></Card>}
 <Card title="Fieldwork"><Link href="/roads" style={styles.link}>Find a road or structure</Link><Link href="/capture" style={styles.link}>Capture assessment</Link><Link href="/assessments" style={styles.link}>Saved assessment history</Link><Link href="/assignments" style={styles.link}>My assignments</Link><Link href="/notifications" style={styles.link}>Notifications</Link></Card>
 </Page>;
}
