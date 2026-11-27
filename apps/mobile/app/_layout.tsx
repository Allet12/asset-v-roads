import '../src/background-sync';
import { WebPwa } from '../src/web-pwa-ui';
import { NativeOfflineLifecycle } from '../src/native-offline-lifecycle';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SessionProvider, useSession } from '../src/session';
import { NotebookProvider } from '../src/notebook';
function Routes(){
 const {session}=useSession();
 return <Stack screenOptions={{headerShown:false}}>
  <Stack.Protected guard={!session}><Stack.Screen name="login"/><Stack.Screen name="activate"/></Stack.Protected>
  <Stack.Protected guard={!!session&&!session.user.mustChangePassword}>
   <Stack.Screen name="(tabs)"/>
   <Stack.Screen name="road/[id]" options={{headerShown:true,title:'Asset360',headerBackTitle:'Roads'}}/>
   <Stack.Screen name="assignments"/><Stack.Screen name="assignment-create"/>
   <Stack.Screen name="scan"/><Stack.Screen name="register-asset"/><Stack.Screen name="sign-batch"/><Stack.Screen name="network-map"/>
   <Stack.Screen name="assessments"/><Stack.Screen name="issues"/><Stack.Screen name="reviews"/>
   <Stack.Screen name="reports"/><Stack.Screen name="notifications"/><Stack.Screen name="preferences"/>
   <Stack.Screen name="administration"/><Stack.Screen name="role-preview"/><Stack.Screen name="offline"/><Stack.Screen name="exchange"/><Stack.Screen name="campaigns"/>
  </Stack.Protected>
  <Stack.Protected guard={!!session}><Stack.Screen name="change-password"/></Stack.Protected>
  <Stack.Screen name="local-notebook"/>
 </Stack>;
}
export default function RootLayout(){return <SessionProvider><NotebookProvider><StatusBar style="dark"/><WebPwa/><NativeOfflineLifecycle/><Routes/></NotebookProvider></SessionProvider>;}
