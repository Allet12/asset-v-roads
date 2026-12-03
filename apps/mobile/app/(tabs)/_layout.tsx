import {Redirect,Tabs} from 'expo-router';
import {useSession} from '../../src/session';
export default function TabLayout(){
 const {session}=useSession();
 if(!session)return <Redirect href="/login"/>;
 if(session.user.mustChangePassword)return <Redirect href="/change-password"/>;
 return <Tabs screenOptions={{headerShown:false}} tabBar={()=>null}>
 <Tabs.Screen name="index" options={{title:'Home'}}/>
 <Tabs.Screen name="roads" options={{title:'Roads'}}/>
 <Tabs.Screen name="capture" options={{title:'Assess'}}/>
 <Tabs.Screen name="map" options={{title:'GIS'}}/>
 <Tabs.Screen name="rrams" options={{title:'RRAMS'}}/>
 <Tabs.Screen name="more" options={{title:'More'}}/>
 </Tabs>;
}
