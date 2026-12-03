import { useRouter } from 'expo-router';
import { useEffect,useState } from 'react';
import {readDeviceState} from '../src/device-state';
import { Redirect } from 'expo-router';
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Action, styles } from '../src/components';
import { errorMessage } from '../src/api';
import { useSession } from '../src/session';
import { websiteTheme as t } from '../src/website-theme';

export default function Login() {
  const { session, signIn, notice } = useSession();
  const router=useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  useEffect(()=>{let alive=true;void readDeviceState<{email?:string}>('recent-login').then(value=>{if(alive&&typeof value?.email==='string')setEmail(current=>current||value.email!);}).catch(()=>{});return ()=>{alive=false;};},[]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const {width}=useWindowDimensions();
  if (session) return <Redirect href={session.user.mustChangePassword ? '/change-password' : '/'} />;
  async function submit() {
    if (busy) return;
    setBusy(true); setError('');
    try { const mode=await signIn(email, password);if(mode==='offline')router.replace('/local-notebook'); }
    catch (cause) { setError(cause instanceof Error&&!(cause as {code?:string}).code?cause.message:errorMessage(cause)); }
    finally { setPassword(''); setBusy(false); }
  }
  return <SafeAreaView testID="website-auth-background" style={auth.root}><KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={auth.canvas} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <View style={[auth.card,width<=520&&auth.smallCard]}>
        <View style={auth.brand}>
          <Image accessibilityLabel="Asset V Roads" source={require('../assets/brand/asset-v-roads-logo.png')} resizeMode="contain" style={auth.logo}/>
          <View><Text style={auth.brandTitle}>Municipal Roads Workspace</Text><Text style={auth.brandSubtitle}>Secure access and evidence assurance</Text></View>
        </View>
        <View style={auth.panel}>
        <Text style={auth.kicker}>WELCOME BACK</Text>
        <Text accessibilityRole="header" style={auth.title}>Sign in</Text>
        <Text style={auth.description}>Use your authorised public-sector workspace account.</Text>
        {!!notice && <Text accessibilityRole="alert" style={styles.body}>{notice}</Text>}
        <Text nativeID="email-label" style={auth.label}>Email</Text>
        <TextInput accessibilityLabel="Email address" style={styles.input} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="username" editable={!busy} maxLength={254} />
        <Text style={auth.label}>Password</Text>
        <TextInput accessibilityLabel="Password" style={styles.input} value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" textContentType="password" editable={!busy} onSubmitEditing={() => void submit()} returnKeyType="go" />
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        <Action fullWidth label={busy ? 'Signing in…' : 'Sign in securely'} onPress={() => void submit()} disabled={busy||!email.trim()||!password} />
        </View>
      </View>
    </ScrollView>
  </KeyboardAvoidingView></SafeAreaView>;
}
const auth=StyleSheet.create({
  root:{flex:1,backgroundColor:t.authBackground},canvas:{flexGrow:1,justifyContent:'center',alignItems:'center',paddingVertical:40,paddingHorizontal:20},
  card:{width:'100%',maxWidth:530,padding:42,borderWidth:1,borderColor:'#d9e8eb',borderRadius:22,backgroundColor:'#fff',boxShadow:'0px 24px 80px rgba(13,54,69,0.13)',gap:16},smallCard:{paddingVertical:24,paddingHorizontal:20,borderRadius:16},
  brand:{alignItems:'center',gap:15,paddingBottom:26,marginBottom:10,borderBottomWidth:1,borderBottomColor:'#e3edef'},logo:{width:150,height:96},brandTitle:{fontSize:19,fontWeight:'700',color:'#123746',textAlign:'center',lineHeight:24},brandSubtitle:{fontSize:13,color:'#67808c',textAlign:'center',marginTop:4},
  panel:{gap:16},kicker:{color:'#078b99',fontSize:12,fontWeight:'800',letterSpacing:1.44},title:{color:t.authInk,fontSize:36,fontWeight:'700',letterSpacing:-1.2,lineHeight:43},description:{color:t.authMuted,fontSize:15,lineHeight:25.5,marginBottom:6},label:{color:'#355866',fontSize:14,fontWeight:'600'},
});
