import { useState } from 'react';
import { Redirect, useRouter } from 'expo-router';
import { Text, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Action, Card, Page, styles } from '../src/components';
import { errorMessage } from '../src/api';
import { useSession } from '../src/session';
export default function ChangePassword() {
  const { session, changePassword, signOut } = useSession();
  const router = useRouter();
  const [current, setCurrent] = useState(''), [next, setNext] = useState(''), [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  if (!session) return <Redirect href="/login" />;
  async function submit() {
    if (busy) return;
    if (next !== confirm) { setError('New passwords do not match.'); return; }
    setBusy(true); setError('');
    try { await changePassword(current, next); router.replace('/'); }
    catch (cause) { setError(errorMessage(cause)); }
    finally { setCurrent(''); setNext(''); setConfirm(''); setBusy(false); }
  }
  return <SafeAreaView style={{ flex: 1, backgroundColor: '#f5f8fc' }}><Page title="Change password" description={session.user.mustChangePassword ? 'Your account requires a password change before you continue.' : 'Update your existing Asset V Roads password.'} notice="Account security">
    <Card title="Choose a new password">
      <Text style={styles.body}>Current password</Text><TextInput accessibilityLabel="Current password" value={current} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" style={styles.input} editable={!busy} />
      <Text style={styles.body}>New password (12–128 characters)</Text><TextInput accessibilityLabel="New password" value={next} onChangeText={setNext} secureTextEntry autoComplete="new-password" style={styles.input} editable={!busy} maxLength={128} />
      <Text style={styles.body}>Confirm new password</Text><TextInput accessibilityLabel="Confirm new password" value={confirm} onChangeText={setConfirm} secureTextEntry autoComplete="new-password" style={styles.input} editable={!busy} maxLength={128} />
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <Action label={busy ? 'Updating password…' : 'Update password'} onPress={() => { void submit(); }} disabled={busy} />
      <Text style={styles.body}>If the update succeeds but connection confirmation fails, sign out and sign in with your new password.</Text>
      <Action label="Sign out" onPress={() => { void signOut(); }} disabled={busy} />
      {!session.user.mustChangePassword && <Action label="Back to workspace" onPress={() => router.back()} disabled={busy} />}
    </Card>
  </Page></SafeAreaView>;
}
