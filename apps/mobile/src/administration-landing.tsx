import {useCallback,useState,type ReactNode} from 'react';
import {useRouter} from 'expo-router';
import {Pressable,Text,View} from 'react-native';
import {Action,Card,styles} from './components';
import {WebsiteIcon} from './website-icon';
import type {WebsiteIconName} from './website-icon-data';
import {api,useSession} from './session';
import {useRemote} from './use-remote';
const openArrow=(open:boolean)=>open?'\u2303':'\u2304';
function SettingRow({icon,title,description,onPress,expanded}:{icon:WebsiteIconName;title:string;description:string;onPress:()=>void;expanded?:boolean}){return <Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={onPress} style={{flexDirection:'row',alignItems:'center',gap:14,minHeight:78,padding:16,borderWidth:1,borderColor:'#dce8e9',borderRadius:14,backgroundColor:'#fff'}}><WebsiteIcon name={icon} size={23}/><View style={{flex:1,gap:6}}><Text style={{fontSize:16,fontWeight:'700',color:'#133e47'}}>{title}</Text><Text style={styles.body}>{description}</Text></View><Text style={{fontSize:22,color:'#16818a'}}>{expanded===undefined?'\u203a':openArrow(expanded)}</Text></Pressable>;}
function Disclosure({icon,title,description,children,initial=false}:{icon:WebsiteIconName;title:string;description:string;children:ReactNode;initial?:boolean}){const [open,setOpen]=useState(initial);return <View style={{gap:8}}><SettingRow icon={icon} title={title} description={description} expanded={open} onPress={()=>setOpen(!open)}/>{open&&<View style={{gap:8,paddingLeft:12}}>{children}</View>}</View>;}
export function AdministrationLanding({onOpen}:{onOpen:(mode:string,section?:string)=>void}){
 const {session,preview}=useSession(),token=session?.sessionToken||'',router=useRouter();
 const load=useCallback((signal:AbortSignal)=>api.dashboard(token,signal),[token]),remote=useRemote('dashboard',token,load);
 const counts=remote.data?.counts as Record<string,unknown>|undefined;
 const count=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)?n.toLocaleString('en-ZA'):'\u2014';
 return <><Action label="＋ Invite user" disabled={!!preview} onPress={()=>onOpen('users')}/><View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>{[['Assets',counts?.assets],['Approvals',remote.data?.pendingApprovals],['Issues',remote.data?.openExceptions]].map(([label,value])=><View key={String(label)} style={{flex:1,minWidth:90,padding:16,gap:8,borderWidth:1,borderColor:'#dce8e9',borderRadius:12}}><Text style={styles.body}>{String(label)}</Text><Text style={{fontSize:24,color:'#133e47',fontWeight:'800'}}>{count(value)}</Text></View>)}</View>
 <SettingRow icon="users" title="Manage users" description="View and manage workspace users, their access and permissions." onPress={()=>onOpen('users')}/>
 <Disclosure initial icon="shield" title="Roles & permissions" description="Configure roles and manage workspace permissions for municipal teams."><SettingRow icon="users" title="Roles" description="View and manage user roles." onPress={()=>onOpen('roles')}/><SettingRow icon="shield" title="Permissions" description="Control feature and data access." onPress={()=>onOpen('roles')}/><SettingRow icon="settings" title="Access settings" description="Manage workspace access rules." onPress={()=>onOpen('settings','security')}/></Disclosure>
 <Disclosure icon="users" title="Municipal roles & access" description="Manage council-specific roles and access settings."><Card>{['System Administrator — governance and configuration','Asset Manager — road-register management','Field Verifier — photos, GPS, QR and observations','Supervisor / Approver — independent decisions','Finance — costing and financial reporting','Internal Audit — integrity checks and audit evidence','Executive — read-only management reports'].map(label=><Text key={label}>{label}</Text>)}<Action label="Manage roles" onPress={()=>onOpen('roles')}/></Card></Disclosure>
 <Disclosure icon="shield" title="Commissioning & security" description="Workspace commissioning and security controls."><Card>{['Signed-in access and role permissions','Separate maker and checker controls','Source evidence and immutable history','Secure data exchange receipts','TMH methodology sign-off and municipal UAT'].map(label=><Text key={label}>{label}</Text>)}<Action label="Security settings" onPress={()=>onOpen('settings','security')}/><Action variant="secondary" label="Offline & sync" onPress={()=>router.push('/offline')}/></Card></Disclosure>
 <SettingRow icon="refresh" title="Administration activity" description="View the authorised audit trail for recent changes." onPress={()=>router.push('/reports?section=audit')}/>
 </>;
}
