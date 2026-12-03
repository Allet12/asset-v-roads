import {Link,useGlobalSearchParams,usePathname,type Href} from 'expo-router';
import {Platform,Pressable,Text,View,useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useSession} from './session';
import {roleActions,navigationSelected} from './role-navigation';
import {WebsiteIcon} from './website-icon';
export function RoleNavigationBar(){
 const {session,preview}=useSession(),path=usePathname(),params=useGlobalSearchParams<{section?:string}>(),{width}=useWindowDimensions();
 if(!session||session.user.mustChangePassword||width>=1000)return null;
 return <SafeAreaView edges={['bottom']} style={{backgroundColor:'#fff',borderTopWidth:1,borderTopColor:'#dce8e9'}}><View testID="role-navigation" accessibilityLabel="Role-specific mobile actions" style={{flexDirection:'row',minHeight:68}}>{roleActions(session.user,{preview:!!preview}).map(action=>{const selected=navigationSelected(action,path,params.section);return <Link key={action.id} href={action.href as Href} asChild><Pressable accessibilityRole="link" accessibilityState={{selected}} accessibilityLabel={action.label} style={{flex:1,minWidth:0,minHeight:64,alignItems:'center',justifyContent:'center',gap:6,paddingHorizontal:3,backgroundColor:selected?'#effcf9':'#fff'}}><WebsiteIcon name={action.icon} size={23} color={selected?'#009d98':'#617b93'}/><Text numberOfLines={1} style={{fontSize:11,color:selected?'#009d98':'#617b93',fontWeight:selected?'700':'500'}}>{action.label}</Text></Pressable></Link>;})}</View></SafeAreaView>;
}
