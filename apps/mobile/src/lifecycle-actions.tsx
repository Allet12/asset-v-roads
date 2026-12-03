import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Asset360 } from './api';
import { ApiError, errorMessage } from './api';
import { Action, styles } from './components';
import { api, useSession } from './session';
import { can, lifecycleForms, lifecycleValues, validateLifecycle, type LifecycleMode } from './workflows';
import { newSubmissionId } from './device-actions';

export function LifecycleActions({ asset, onChanged }: { asset: Asset360; onChanged: () => void }) {
  const { session, expire } = useSession();
  const [mode, setMode] = useState<LifecycleMode | null>(null), [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false), locked = useRef(false), changed = useRef(false);
  const [error, setError] = useState(''), [receipt, setReceipt] = useState(''), [uncertain, setUncertain] = useState(false);
  const reference = useRef(''), request = useRef(new AbortController());
  useEffect(() => () => request.current.abort(), []);
  if (!session) return null;
  const user = session.user, token = session.sessionToken;
  function open(next: LifecycleMode) {
    if (locked.current) return;
    request.current.abort(); request.current = new AbortController();
    setMode(next); setValues(lifecycleValues(next)); setError(''); setReceipt(''); setUncertain(false); reference.current = newSubmissionId();
  }
  function close() { if (locked.current) return; request.current.abort(); setMode(null); if (changed.current) { changed.current = false; onChanged(); } }
  async function submit() {
    if (!mode || locked.current) return;
    const allowed = mode === 'incident' ? can(user, 'exceptions.write') : can(user, 'assets.write');
    if (!allowed) { setError('Your role does not permit this action.'); return; }
    locked.current = true; setBusy(true); setError('');
    try {
      const data = validateLifecycle(mode, values);
      const signal = request.current.signal;
      const result = mode === 'maintenance' ? await api.maintenance(token, asset.id, data, reference.current, signal)
        : mode === 'incident' ? await api.incident(token, asset.id, data, reference.current, signal)
        : await api.requestApproval(token, asset.id, mode === 'disposal' ? 'Disposal' : 'Transfer', String(data.reason || ''), { transactionKind: mode === 'disposal' ? 'DISPOSAL_PROPOSED' : 'TRANSFER_REQUESTED', ...data }, reference.current, signal);
      changed.current = true; setUncertain(true);
      setReceipt((mode === 'disposal' || mode === 'transfer' ? 'Request is Pending. A different authorised approver must decide it. ' : 'Server record acknowledged. ') + 'Reference: ' + String(result.id));
    } catch (cause) {
      if (request.current.signal.aborted) return;
      if (cause instanceof ApiError && cause.status === 401) expire(token);
      const unknown = cause instanceof ApiError && ['NETWORK', 'TIMEOUT', 'INVALID_RESPONSE'].includes(cause.code);
      if (unknown) { setUncertain(true); changed.current = true; }
      setError((cause instanceof ApiError ? errorMessage(cause) : cause instanceof Error ? cause.message : 'The action could not be completed.') + (unknown ? ' Result unconfirmed; refresh and review history before submitting again.' : ''));
    } finally { locked.current = false; setBusy(false); }
  }
  return <>
    <Action label="Log maintenance" disabled={!can(user, 'assets.write')} onPress={() => open('maintenance')} />
    <Action label="Open loss / incident case" disabled={!can(user, 'exceptions.write')} onPress={() => open('incident')} />
    <Action label="Propose disposal for approval" disabled={!can(user, 'assets.write')} onPress={() => open('disposal')} />
    <Text style={styles.body}>Roads and structures are immovable. Custody handovers and temporary loans are not applicable to these asset types.</Text>
    <Modal visible={mode !== null} onRequestClose={close} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={{ flex: 1, backgroundColor: '#f5f8fc' }}><ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{mode ? lifecycleForms[mode].title : ''}</Text><Text style={styles.body}>{asset.asset_tag} · {asset.name}</Text>
        {mode === 'disposal' && <Text style={styles.body}>This submits a proposal. It does not dispose of the asset or approve your own request.</Text>}
        {mode && lifecycleForms[mode].fields.map(field => <View key={field.key} style={{ gap: 8 }}>
          <Text style={styles.body}>{field.label}{field.required ? ' · Required' : ''}</Text>
          {field.choices ? <View style={{ gap: 6 }}>{field.choices.map(choice => <Pressable key={choice} accessibilityRole="button" accessibilityState={{ selected: values[field.key] === choice, disabled: busy || uncertain }} disabled={busy || uncertain} onPress={() => setValues(previous => ({ ...previous, [field.key]: choice }))} style={{ padding: 12, minHeight: 48, borderWidth: 1, borderColor: values[field.key] === choice ? '#0694a7' : '#b8cfc3', borderRadius: 8, backgroundColor: values[field.key] === choice ? '#dceee5' : '#fff' }}><Text style={styles.body}>{choice}</Text></Pressable>)}</View>
          : <TextInput accessibilityLabel={field.label} value={values[field.key] || ''} onChangeText={value => setValues(previous => ({ ...previous, [field.key]: value }))} keyboardType={field.type === 'money' ? 'decimal-pad' : 'default'} multiline={field.type === 'notes'} editable={!busy && !uncertain} maxLength={field.type === 'notes' ? 4000 : 200} style={styles.input} />}
        </View>)}
        {busy && <ActivityIndicator accessibilityLabel="Submitting action" />}
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {!!receipt && <Text accessibilityLiveRegion="polite" style={styles.body}>{receipt}</Text>}
        <Action label={mode === 'disposal' || mode === 'transfer' ? 'Submit proposal for approval' : 'Save record'} onPress={() => { void submit(); }} disabled={busy || uncertain} />
        <Action label={changed.current ? 'Done · refresh road' : 'Cancel'} onPress={close} disabled={busy} />
      </ScrollView></SafeAreaView>
    </Modal>
  </>;
}
