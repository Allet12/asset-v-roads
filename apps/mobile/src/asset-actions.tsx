import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError, errorMessage, type Asset360, type AssetRecord } from './api';
import { Action, Card, styles } from './components';
import { api, useSession } from './session';
import { captureGps, cleanupEvidenceSource, newSubmissionId, pickEvidence, sharePdf } from './device-actions';
import { acknowledgeStoredEvidence, listPendingEvidence, readPendingEvidence, rememberEvidenceTicket, retainEvidence } from './evidence-vault';
import { can, canGeneratePack, validatePosition, verificationError, type PendingEvidence, type PositionObservation, type VerificationPolicy, type VaultOwner } from './workflows';
import { buildGrantEvidencePdf } from './vendor/grant-evidence-pdf.mjs';
import { apiConfig } from './config';

type Mode = 'verify' | 'position' | 'pack' | 'upload';
function Check({ label, checked, onChange, disabled = false }: { label: string; checked: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 8 }}><Text style={[styles.body, { flex: 1 }]}>{label}</Text><Switch disabled={disabled} accessibilityLabel={label} value={checked} onValueChange={onChange} /></View>;
}
export function AssetActions({ asset, onChanged, evidenceOnly=false }: { asset: Asset360; onChanged: () => void;evidenceOnly?:boolean }) {
  const { session, expire } = useSession();
  const token = session?.sessionToken || '';
  const [mode, setMode] = useState<Mode | null>(null);
  const [busy, setBusy] = useState(false), busyRef = useRef(false);
  const controller = useRef(new AbortController()), changed = useRef(false);
  const [error, setError] = useState(''), [success, setSuccess] = useState(''), [uncertain, setUncertain] = useState(false);
  const [workspace, setWorkspace] = useState<{ id: string; name: string } | null>(null);
  const [policy, setPolicy] = useState<VerificationPolicy | null>(null);
  const [gps, setGps] = useState<PositionObservation | null>(null);
  const [documents, setDocuments] = useState<AssetRecord[]>([]);
  const [pending, setPending] = useState<PendingEvidence[]>([]);
  const [evidenceIds, setEvidenceIds] = useState<string[]>([]);
  const [tagConfirmed, setTagConfirmed] = useState(false), [locationMatched, setLocationMatched] = useState(false);
  const [serialMatched, setSerialMatched] = useState(false), [custodianConfirmed, setCustodianConfirmed] = useState(false);
  const [condition, setCondition] = useState(asset.condition);
  const [submissionId, setSubmissionId] = useState('');
  useEffect(() => () => controller.current.abort(), []);
  if (!session) return null;
  const user = session.user;
  const owner: VaultOwner | null = workspace ? { userId: user.id, entityId: workspace.id, project: apiConfig.baseUrl } : null;
  const writable = can(user, 'verification.write'), uploadable = can(user, 'evidence.write');
  async function perform(job: () => Promise<void>, mutation = false) {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError(''); setSuccess('');
    try { await job(); }
    catch (cause) {
      if (controller.current.signal.aborted) return;
      if (cause instanceof ApiError && cause.status === 401) expire(token);
      const ambiguous = mutation && cause instanceof ApiError && ['NETWORK', 'TIMEOUT', 'INVALID_RESPONSE'].includes(cause.code);
      if (ambiguous) { setUncertain(true); changed.current = true; }
      const message = cause instanceof ApiError ? errorMessage(cause) : cause instanceof Error ? cause.message : 'The action could not be completed.';
      setError(ambiguous ? message + ' The server result is unconfirmed. Refresh the road and review its history before submitting again.' : message);
    } finally { busyRef.current = false; setBusy(false); }
  }
  function close() {
    if (busyRef.current) return;
    controller.current.abort(); setMode(null); setGps(null);
    if (changed.current) { changed.current = false; onChanged(); }
  }
  function open(next: Mode) {
    if (busyRef.current) return;
    controller.current.abort(); controller.current = new AbortController();
    setMode(next); setError(''); setSuccess(''); setUncertain(false); setGps(null);
    setPolicy(null); setWorkspace(null); setDocuments([]); setPending([]); setEvidenceIds([]);
    setTagConfirmed(false); setLocationMatched(false); setSerialMatched(false); setCustodianConfirmed(false);
    setCondition(asset.condition); setSubmissionId(newSubmissionId());
    void perform(async () => {
      const scope = await api.workspace(token, controller.current.signal);
      setWorkspace(scope);
      if (next === 'verify' || next === 'upload') {
        const [rules, stored, queued] = await Promise.all([
          api.verificationPolicy(token, controller.current.signal),
          api.assetRecords(token, asset.id, 'documents', controller.current.signal),
          listPendingEvidence({ userId: user.id, entityId: scope.id, project: apiConfig.baseUrl }, asset.id),
        ]);
        setPolicy(rules); setDocuments(stored); setPending(queued);
      }
    });
  }
  async function upload(entry: PendingEvidence, boundOwner: VaultOwner) {
    const file = await readPendingEvidence(boundOwner, entry.id);
    let ticket = entry.ticket, receipt: AssetRecord | null = null;
    try {
      if (ticket) {
        try { receipt = await api.finalizeEvidence(token, ticket, file, controller.current.signal); }
        catch (cause) {
          if (!(cause instanceof ApiError) || cause.code !== 'EVIDENCE_MISSING') throw cause;
          ticket = await api.renewEvidenceTicket(token, ticket.evidenceId, controller.current.signal);
          await rememberEvidenceTicket(boundOwner, entry.id, ticket);
        }
      } else {
        ticket = await api.evidenceTicket(token, asset.id, file, controller.current.signal);
        await rememberEvidenceTicket(boundOwner, entry.id, ticket);
      }
      if (!receipt) receipt = await api.uploadEvidence(token, ticket!, file, controller.current.signal);
      await acknowledgeStoredEvidence(boundOwner, entry.id, receipt);
      setDocuments(previous => [...previous.filter(item => item.id !== receipt!.id), receipt!]);
      setEvidenceIds(previous => [...new Set([...previous, String(receipt!.id)])]);
      setPending(previous => previous.filter(item => item.id !== entry.id));
      changed.current = true; setSuccess('Original evidence received and hash-checked by the server. Status: Stored.');
    } finally { new Uint8Array(file.bytes).fill(0); }
  }
  function attach(source: 'camera' | 'file') {
    if (!owner || !uploadable) return;
    void perform(async () => {
      const file = await pickEvidence(source);
      if (!file) return;
      try {
        const entry = await retainEvidence(owner, asset.id, file);
        cleanupEvidenceSource(file);
        setPending(previous => [...previous, entry]);
        await upload(entry, owner);
      } finally { new Uint8Array(file.bytes).fill(0); }
    });
  }
  async function readGps() {
    const reading = await captureGps(), problem = validatePosition(reading);
    if (problem) throw new Error(problem);
    setGps(reading);
  }
  function savePosition() {
    if (!gps || !writable || asset.revision == null) return;
    void perform(async () => {
      const problem = validatePosition(gps); if (problem) throw new Error(problem);
      await api.capturePosition(token, asset.id, asset.revision!, gps, submissionId, controller.current.signal);
      changed.current = true; setUncertain(true);
      setSuccess('GPS observation acknowledged by the server. It remains unverified in History and does not change the registered road centreline.');
    }, true);
  }
  function submitVerification() {
    if (!gps || !policy || !writable || asset.revision == null) return;
    const draft = { assetId: asset.id, revision: asset.revision, evidenceIds, serialMatched, custodianConfirmed, locationMatched, condition: condition.trim(), capturedAt: gps.capturedAt, idempotencyKey: submissionId, latitude: gps.latitude, longitude: gps.longitude, accuracyM: gps.accuracyM };
    void perform(async () => {
      const problem = verificationError(asset, policy, draft, tagConfirmed, documents);
      if (problem) throw new Error(problem);
      if (!draft.condition || draft.condition.length > 100) throw new Error('Record the observed condition.');
      const receipt = await api.verify(token, draft, controller.current.signal);
      changed.current = true; setUncertain(true);
      setSuccess('Asset verification acknowledged. Reference: ' + String(receipt.id) + '. This is separate from engineering assessment approval.');
    }, true);
  }
  function generatePack() {
    if (!workspace || !canGeneratePack(user)) return;
    void perform(async () => {
      const pack = await api.auditPack(token, asset.id, controller.current.signal);
      if (pack.entityId !== workspace.id) throw new Error('The evidence manifest belongs to a different workspace.');
      let chain: AssetRecord & { valid: boolean } | null = null;
      try { chain = await api.auditChain(token, controller.current.signal); }
      catch (cause) { if (cause instanceof ApiError && cause.status === 401) throw cause; }
      const bytes = buildGrantEvidencePdf(pack, { selectedAsset: true, entityName: workspace.name, chain });
      changed.current = true;
      await sharePdf(bytes, 'Asset-V-Evidence-' + asset.asset_tag.replace(/[^a-zA-Z0-9_-]/g, '_') + '-' + newSubmissionId() + '.pdf');
      setSuccess('The evidence PDF was prepared using the authorised server manifest. Use the device share sheet to save or print it. Required engineering sign-off remains separate.');
    });
  }
  const titles = { verify: 'Verify asset', position: 'Capture position', pack: 'Generate evidence pack', upload: 'Original evidence' };
  return <>
    {!evidenceOnly&&<Action label="Verify asset" disabled={!writable} onPress={() => open('verify')} />}
    {!evidenceOnly&&<Action label="Capture position" disabled={!writable} onPress={() => open('position')} />}
    {!evidenceOnly&&<Action label="Generate evidence pack" disabled={!canGeneratePack(user)} onPress={() => open('pack')} />}
    <Action label="Add original evidence" disabled={!uploadable} onPress={() => open('upload')} />
    {!evidenceOnly&&!writable && <Text style={styles.body}>Your assigned role does not permit field verification or position capture.</Text>}
    {!evidenceOnly&&!canGeneratePack(user) && <Text style={styles.body}>Evidence report generation requires the assigned audit/report permission.</Text>}
    <Modal visible={mode !== null} onRequestClose={close} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={{ flex: 1, backgroundColor: '#f5f8fc' }}>
        <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={[styles.content, { paddingBottom: 40 }]} keyboardShouldPersistTaps="handled">
          <Text accessibilityRole="header" style={styles.title}>{mode ? titles[mode] : ''}</Text>
          <Text style={styles.body}>{asset.asset_tag} · {asset.name}</Text>
          <Text style={styles.body}>Revision {asset.revision ?? 'unknown'} · {workspace?.name || 'Checking workspace…'}</Text>
          {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          {!!success && <Card title="Action result"><Text accessibilityLiveRegion="polite" style={styles.body}>{success}</Text></Card>}
          {busy && <ActivityIndicator accessibilityLabel="Action in progress" />}
          {workspace && (mode === 'position' || mode === 'verify') && <Card title="Fresh field GPS">
            <Text style={styles.body}>Location is requested only when you press Capture GPS. The reading includes its capture time and reported horizontal accuracy.</Text>
            {gps && <Text selectable style={styles.body}>{gps.latitude.toFixed(6)}, {gps.longitude.toFixed(6)} · ±{Math.round(gps.accuracyM)} m · {gps.capturedAt}</Text>}
            {policy && <Text style={styles.body}>Verification policy: accuracy must be at most {policy.gpsAccuracyMaxM} m.</Text>}
            <Action label={gps ? 'Recapture GPS' : 'Capture GPS'} onPress={() => { void perform(readGps); }} disabled={busy || uncertain} />
            {mode === 'position' && <Action label="Save unverified GPS observation" disabled={busy || !gps || uncertain || asset.revision == null} onPress={savePosition} />}
          </Card>}
          {mode === 'verify' && workspace && <Card title="Observed checks">
            <Check label={'I checked the asset tag: ' + asset.asset_tag} checked={tagConfirmed} onChange={setTagConfirmed} disabled={busy || uncertain} />
            <Check label="I confirmed the observed location" checked={locationMatched} onChange={setLocationMatched} disabled={busy || uncertain} />
            <Check label={'Secondary ID matched (optional): ' + (asset.serial_number || 'not recorded')} checked={serialMatched} onChange={setSerialMatched} disabled={busy || uncertain} />
            <Check label={'Responsible unit confirmed (optional): ' + (asset.current_custodian_name || 'unassigned')} checked={custodianConfirmed} onChange={setCustodianConfirmed} disabled={busy || uncertain} />
            <Text style={styles.body}>Observed condition</Text>
            <TextInput accessibilityLabel="Observed condition" value={condition} onChangeText={setCondition} style={styles.input} editable={!busy && !uncertain} maxLength={100} />
          </Card>}
          {(mode === 'verify' || mode === 'upload') && workspace && <Card title="Original evidence">
            <Text style={styles.body}>{Platform.OS === 'web' ? 'Browser preview keeps pending originals in memory until uploaded; reloading discards them.' : 'Pending originals are retained encrypted for this account and workspace. Confirmed Stored files can be attached to verification.'}</Text>
            <Action label="Take and upload original photo" disabled={busy || !uploadable || !policy || uncertain} onPress={() => attach('camera')} />
            <Action label="Attach and upload original file" disabled={busy || !uploadable || !policy || uncertain} onPress={() => attach('file')} />
            {pending.map(entry => <View key={entry.id} style={{ gap: 8, paddingVertical: 10 }}><Text style={styles.body}>{entry.originalFilename} · upload pending</Text><Action label="Resume original upload" disabled={busy || uncertain} onPress={() => { if (owner) void perform(() => upload(entry, owner)); }} /></View>)}
            {documents.filter(item => item.status === 'Stored').slice(0, 50).map(item => <Pressable key={String(item.id)} accessibilityRole="checkbox" accessibilityState={{ checked: evidenceIds.includes(String(item.id)), disabled: busy || uncertain }} disabled={busy || uncertain} onPress={() => setEvidenceIds(previous => previous.includes(String(item.id)) ? previous.filter(id => id !== item.id) : [...previous, String(item.id)])} style={{ paddingVertical: 12 }}>
              <Text style={styles.body}>{evidenceIds.includes(String(item.id)) ? '☑' : '☐'} {String(item.original_filename || item.id)} · Stored</Text>
            </Pressable>)}
          </Card>}
          {mode === 'verify' && <Action label="Submit asset verification" disabled={busy || !policy || !gps || !writable || uncertain || !tagConfirmed || !locationMatched || !evidenceIds.length} onPress={submitVerification} />}
          {mode === 'pack' && <Card title="Evidence PDF">
            <Text style={styles.body}>Generate the same server-backed supporting evidence report as the website and save, print or share it using your device. It is not an engineering approval or grant eligibility certificate.</Text>
            <Action label="Generate and save/share PDF" onPress={generatePack} disabled={busy || !workspace || !canGeneratePack(user)} />
          </Card>}
          {!workspace && !busy && <Action label="Retry loading action" onPress={() => { if (mode) open(mode); }} />}
          <Action label={changed.current ? 'Done · refresh road' : 'Close'} onPress={close} disabled={busy} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  </>;
}
