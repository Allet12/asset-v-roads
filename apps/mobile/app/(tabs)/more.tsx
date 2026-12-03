import {Text} from 'react-native';
import {Link} from 'expo-router';
import {Action,Card,Page,styles} from '../../src/components';
import {useSession} from '../../src/session';
import {isAdmin} from '../../src/workspace-api';
export default function More(){const {session,signOut}=useSession();return <Page title="Workspace" description="">
 <Card title="WORKSPACE">{[['/','Road Operations'],['/roads','Roads & Structures'],['/inventory','Inventory'],['/capture','Road Infrastructure Assets'],['/issues','Road Defects & Issues'],['/network-map','Road GIS & Mapping'],['/reports?section=audit','Road Evidence Audit'],['/reports','Road Reports']].map(([href,label])=><Link key={href} href={href as '/roads'} style={styles.link}>{label}</Link>)}{isAdmin(session?.user.role||'')&&<Link href="/administration" style={styles.link}>Administration</Link>}</Card>
 <Card title="Offline"><Link href="/local-notebook" style={styles.link}>Saved roads and drafts</Link><Link href="/offline" style={styles.link}>Encrypted drafts and sync</Link></Card>
 <Card title="Account"><Text>{session?.user.displayName}</Text><Text>{session?.user.email}</Text><Link href="/change-password" style={styles.link}>Change password</Link><Action label="Sign out" onPress={()=>{void signOut();}}/></Card>
 </Page>;}
