import '../src/background-sync';
import { AppAlertHost } from '../src/app-alert';
import { AutomaticOfflineStatus } from '../src/automatic-offline-status';
import { WebPwa } from '../src/web-pwa-ui';
import { NativeOfflineLifecycle } from '../src/native-offline-lifecycle';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SessionProvider, useSession } from '../src/session';
import { NotebookProvider } from '../src/notebook';
import {View,ActivityIndicator} from 'react-native';
import {RoleNavigationBar} from '../src/role-navigation-bar';
import {SafeAreaProvider} from 'react-native-safe-area-context';
function Routes(){
 const {session,restoring}=useSession();
 if(restoring)return <View style={{flex:1,alignItems:'center',justifyContent:'center'}}><ActivityIndicator accessibilityLabel="Loading"/></View>;
 return <Stack screenOptions={{headerShown:false}}>
  <Stack.Protected guard={!session}><Stack.Screen name="login"/><Stack.Screen name="activate"/></Stack.Protected>
  <Stack.Protected guard={!!session&&!session.user.mustChangePassword}>
   <Stack.Screen name="(tabs)"/>
   <Stack.Screen name="road/[id]" options={{headerShown:false}}/>
   <Stack.Screen name="assignments"/><Stack.Screen name="assignment-create"/>
   <Stack.Screen name="scan"/><Stack.Screen name="register-asset"/><Stack.Screen name="sign-batch"/><Stack.Screen name="network-map"/>
   <Stack.Screen name="approvals"/><Stack.Screen name="validation"/><Stack.Screen name="record-track"/><Stack.Screen name="inventory"/><Stack.Screen name="assessments"/><Stack.Screen name="issues"/><Stack.Screen name="reviews"/>
   <Stack.Screen name="reports"/><Stack.Screen name="assessed-km"/><Stack.Screen name="field-status"/><Stack.Screen name="notifications"/><Stack.Screen name="preferences"/>
   <Stack.Screen name="administration"/><Stack.Screen name="role-preview"/><Stack.Screen name="offline"/><Stack.Screen name="exchange"/><Stack.Screen name="campaigns"/>
  </Stack.Protected>
  <Stack.Protected guard={!!session}><Stack.Screen name="change-password"/></Stack.Protected>
  <Stack.Screen name="local-notebook"/><Stack.Screen name="offline-map"/>
 </Stack>;
}
export default function RootLayout(){return <SessionProvider><NotebookProvider><SafeAreaProvider style={{flex:1}}><View style={{flex:1}}><StatusBar style="dark"/><WebPwa/><AutomaticOfflineStatus/><NativeOfflineLifecycle/><Routes/><RoleNavigationBar/><AppAlertHost/></View></SafeAreaProvider></NotebookProvider></SessionProvider>;}
