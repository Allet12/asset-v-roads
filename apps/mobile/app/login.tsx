import { Link } from 'expo-router';
import { useState } from 'react';
import { Redirect } from 'expo-router';
import { KeyboardAvoidingView, Linking, Platform, Text, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Action, Card, Page, styles } from '../src/components';
import { errorMessage } from '../src/api';
import { useSession } from '../src/session';

export default function Login() {
  const { session, signIn, notice } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (session) return <Redirect href={session.user.mustChangePassword ? '/change-password' : '/'} />;
  async function submit() {
    if (busy) return;
    setBusy(true); setError('');
    try { await signIn(email, password); }
    catch (cause) { setError(errorMessage(cause)); }
    finally { setPassword(''); setBusy(false); }
  }
  return <SafeAreaView style={{ flex: 1, backgroundColor: '#f5f8f7' }}><KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <Page title="Sign in" description="Use your existing Asset V Roads account." notice="Live service · Sign-in and read-only road access">
      <Card title="Welcome to the field workspace">
        {!!notice && <Text accessibilityRole="alert" style={styles.body}>{notice}</Text>}
        <Text nativeID="email-label" style={styles.body}>Email address</Text>
        <TextInput accessibilityLabel="Email address" style={styles.input} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="username" editable={!busy} maxLength={254} />
        <Text style={styles.body}>Password</Text>
        <TextInput accessibilityLabel="Password" style={styles.input} value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" textContentType="password" editable={!busy} onSubmitEditing={() => void submit()} returnKeyType="go" />
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        <Action label={busy ? 'Signing in…' : 'Sign in'} onPress={() => void submit()} disabled={busy} />
        <Text style={styles.body}>You will need to sign in again after restarting the app. Your password is never saved.</Text>
      </Card>
      <Link href="/local-notebook" style={styles.link}>Unlock saved offline work</Link>
      <Card title="Need an account?">
        <Text style={styles.body}>Ask your administrator to invite you to the correct municipality and role. Complete the activation email before signing in here.</Text>
        <Action label="Open Asset V Roads website" onPress={() => { void Linking.openURL('https://asset-v-roads.com').catch(() => setError('Could not open the website. Open asset-v-roads.com in your browser.')); }} />
      </Card>
    </Page>
  </KeyboardAvoidingView></SafeAreaView>;
}
