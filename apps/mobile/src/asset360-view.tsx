import { Link } from 'expo-router';
import { OriginalEvidence } from './original-evidence';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Asset360, AssetRecord, Road } from './api';
import { identity, money, date, newest, observedPosition, text } from './asset360-format';
import { Action, Card, styles } from './components';
import { api } from './session';
import { useRemote } from './use-remote';
import RecordedRoadMap from './recorded-road-map';
import { parseRoadGeometry } from './map-geometry';
import { AssetActions } from './asset-actions';
import { LifecycleActions } from './lifecycle-actions';
import {Asset360LinkedRecords} from './asset360-linked-records';

const tabs = ['Overview', 'Control Risk', 'Financial', 'Custody', 'Location', 'Map', 'Verification', 'Maintenance', 'Loss / Disposal', 'Documents', 'History'] as const;
type Tab = typeof tabs[number];

function Fields({ values }: { values: [string, unknown][] }) {
  return <View style={ui.grid}>{values.map(([label, value]) => <View key={label} style={ui.field}><Text style={ui.label}>{label}</Text><Text selectable style={ui.value}>{text(value)}</Text></View>)}</View>;
}
function Result({ loading, error, retry, empty, count }: { loading: boolean; error?: string; retry: () => void; empty: string; count?: number }) {
  if (loading) return <ActivityIndicator accessibilityLabel="Loading records" />;
  if (error) return <><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Action label="Try again" onPress={retry} /></>;
  return count === 0 ? <Text style={styles.body}>{empty}</Text> : null;
}
function RecordedList({ token, id, section }: { token: string; id: string; section: 'custody' | 'maintenance' | 'financial' }) {
  const load = useCallback((signal: AbortSignal) => api.assetRecords(token, id, section, signal), [token, id, section]);
  const result = useRemote(JSON.stringify([token, id, section]), token, load);
  return <>
    <Result {...result} count={result.data?.length} empty="No records were returned by this service." />
    {result.data?.slice(0, 100).map((record, index) => <View style={ui.record} key={text(record.id, String(index))}>
      {section === 'custody' ? <Fields values={[
        ['Custodian', text(record.custodian_name, 'Unassigned')], ['Location', record.location_name],
        ['Started', date(record.started_at)], ['Ended', record.ended_at ? date(record.ended_at) : 'No end recorded'],
      ]} /> : section === 'maintenance' ? <Fields values={[
        ['Kind', record.kind], ['Status', record.status], ['Provider', record.provider],
        ['Service date', date(record.service_date)], ['Cost', money(record.cost)], ['Reference', record.reference_number], ['Notes', record.notes],
      ]} /> : <Fields values={[
        ['Period start', date(record.period_start)], ['Period end', date(record.period_end)],
        ['Depreciation amount', money(record.depreciation_amount)], ['Status', record.run_status],
      ]} />}
    </View>)}
    {!!result.data && result.data.length > 100 && <Text style={styles.body}>Showing the first 100 returned records.</Text>}
    {section === 'financial' && <Text style={styles.body}>Up to 50 recent depreciation runs are returned. Values are recorded amounts; mobile does not calculate depreciation.</Text>}
  </>;
}
export function Asset360View({ asset, token, summary, onChanged, initialTab='Overview',readOnly=false }: { asset: Asset360; token: string; summary: Road | null; onChanged: () => void; initialTab?:Tab;readOnly?:boolean }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const loadDocuments = useCallback((signal: AbortSignal) => api.assetRecords(token, asset.id, 'documents', signal), [token, asset.id]);
  const documents = useRemote(JSON.stringify([token, asset.id, 'documents']), token, loadDocuments);
  const loadIssues=useCallback((signal:AbortSignal)=>api.issues(token,signal),[token]);
  const issues=useRemote('issues',token,loadIssues);
  const matchingIssues=issues.data?.filter(row=>(row.asset_id===asset.id||row.asset_tag===asset.asset_tag)&&String(row.status||'Open').toLowerCase()!=='resolved');
  const exceptionCount=issues.data&&issues.data.length<1000?String(matchingIssues?.length||0):issues.data?'At least '+(matchingIssues?.length||0):issues.loading?'Loading...':'Unavailable';
  const labels = identity(asset, summary);
  const verifications = newest(asset.verifications);
  const lastVerified = verifications.find(record => String(record.status).toLowerCase() === 'verified');
  const position = useMemo(() => observedPosition(asset), [asset]);
  const confidence = asset.verification_confidence == null ? 'Not recorded' : asset.verification_confidence + '%';
  const evidenceCount = documents.data ? String(documents.data.length) : documents.loading ? 'Loading...' : 'Unavailable';
  const geometry = asset.domain_metadata.geometry;
  const hasGeometry = useMemo(() => parseRoadGeometry(geometry).lines.length > 0, [geometry]);
  const location = <Fields values={[
    ['Register location', labels.location], ['Municipality', asset.domain_metadata.municipality], ['Ward', asset.domain_metadata.ward], ['Village', asset.domain_metadata.village],
    ['Road centreline', hasGeometry ? 'Geometry recorded; independent verification required' : 'Not recorded'],
    ['Observed latitude', position ? position.latitude.toFixed(6) : 'Not recorded'], ['Observed longitude', position ? position.longitude.toFixed(6) : 'Not recorded'],
    ['GPS accuracy', position?.accuracy == null ? 'Not recorded' : '+/-' + position.accuracy + ' m'], ['GPS captured', date(position?.capturedAt)],
  ]} />;
  return <>
    {initialTab==='Map'&&tab==='Map'&&<Card title={asset.name+' map'}><RecordedRoadMap geometry={geometry} gps={position} title={asset.name}/></Card>}
    <View style={ui.hero}>
      <Text style={ui.kicker}>ASSET360</Text>
      <View style={ui.badge}><Text style={ui.badgeText}>{asset.verification_status.toUpperCase()}</Text></View>
      <Text accessibilityRole="header" style={ui.heroTitle}>{asset.name}</Text>
      <Text style={ui.heroText}>{asset.asset_tag} - {labels.location}</Text>
      <Text style={ui.heroText}>{labels.classification} - {labels.department}</Text>
      <Text style={ui.confidence}>{confidence}</Text><Text style={ui.heroText}>verification confidence</Text>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={ui.tabs} accessibilityLabel="Asset360 sections">
      {tabs.map(name => <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected: tab === name }} onPress={() => setTab(name)} style={[ui.tab, tab === name && ui.activeTab]}><Text style={[ui.tabText, tab === name && ui.activeTabText]}>{name}</Text></Pressable>)}
    </ScrollView>
    <Card title={tab}>
      {tab === 'Overview' && <>
        <Fields values={[
          ['Asset tag', asset.asset_tag], ['Serial / VIN', text(asset.serial_number, 'None')],
          ['Custodian', text(asset.current_custodian_name, 'Unassigned')], ['Location', labels.location], ['Condition', asset.condition],
          ['Carrying value', money(asset.carrying_value)], ['Department', labels.department], ['Register state', asset.status],
          ['Last verified', lastVerified ? date(lastVerified.captured_at) : readOnly?'Not available offline':verifications.length ? 'No completed verification returned' : 'Never verified'],
          ['Evidence files', evidenceCount], ['Financial reconciliation', asset.financial_match_state], ['Open exceptions', exceptionCount],
          ['Surface', asset.domain_metadata.roadSurface], ['Functional class', asset.domain_metadata.functionalClass],
          ['Width (m)', asset.domain_metadata.widthM], ['Start chainage (km)', asset.domain_metadata.startKm], ['End chainage (km)', asset.domain_metadata.endKm],
        ]} />
        {!!documents.error && <><Text style={styles.error}>Evidence count could not be loaded.</Text><Action label="Retry evidence count" onPress={documents.retry} /></>}
        <Text style={styles.body}>Swipe the section bar to see all Asset360 tabs.</Text>
        <Text style={styles.cardTitle}>Recorded road map</Text>
        <RecordedRoadMap geometry={geometry} gps={position} title={asset.name} />
      </>}
      {tab === 'Control Risk' && <>
        <Fields values={[
          ['Recorded risk score', asset.risk_score], ['Recorded risk band', asset.risk_band], ['Verification confidence', confidence],
          ['Financial reconciliation', asset.financial_match_state], ['Custodian', text(asset.current_custodian_name, 'Unassigned')],
          ['Observed GPS', position ? 'Recorded' : 'Not recorded'], ['Open exceptions', exceptionCount],
        ]} />
        <Text style={styles.body}>Risk values are supplied by the server. No mobile risk score is calculated. A missing exception count does not mean there are no exceptions.</Text>
      </>}
      {tab === 'Financial' && <>
        <Fields values={[
          ['Acquisition cost', money(asset.acquisition_cost)], ['Acquisition date', date(asset.acquisition_date)], ['Carrying value', money(asset.carrying_value)],
          ['Useful life (months)', asset.useful_life_months], ['Residual value', money(asset.residual_value)], ['Accumulated depreciation', money(asset.accumulated_depreciation)],
          ['Impairment value', money(asset.impairment_value)], ['Financial reconciliation', asset.financial_match_state],
        ]} />
        <Text style={styles.cardTitle}>Recorded depreciation runs</Text>
        <RecordedList key="financial" token={token} id={asset.id} section="financial" />
      </>}
      {tab === 'Custody' && <><Fields values={ [['Current custodian', text(asset.current_custodian_name, 'Unassigned')]] } /><RecordedList key="custody" token={token} id={asset.id} section="custody" /></>}
      {tab === 'Location' && location}
      {tab === 'Map' && <>
        {initialTab!=='Map'&&<RecordedRoadMap geometry={geometry} gps={position} title={asset.name} />}
        {location}
      </>}
      {tab === 'Verification' && <>
        <Fields values={ [['Status', asset.verification_status], ['Confidence', confidence]] } />
        {!verifications.length && <Text style={styles.body}>No verification records were returned.</Text>}
        {verifications.slice(0, 50).map((record, index) => <View key={text(record.id, String(index))} style={ui.record}><Fields values={[
          ['Captured', date(record.captured_at)], ['Status', record.status], ['Confidence', record.confidence_score == null ? 'Not recorded' : text(record.confidence_score) + '%'],
          ['Serial matched', boolean(record.serial_matched)], ['Custodian confirmed', boolean(record.custodian_confirmed)], ['Location matched', boolean(record.location_matched)],
          ['Latitude', record.latitude], ['Longitude', record.longitude], ['GPS accuracy (m)', record.accuracy_m],
          ['Linked evidence references', Array.isArray(record.evidence_ids) ? record.evidence_ids.length : 'Not recorded'],
        ]} /></View>)}
        {verifications.length > 50 && <Text style={styles.body}>Showing the 50 most recent verification records.</Text>}
      </>}
      {tab === 'Maintenance' && <RecordedList key="maintenance" token={token} id={asset.id} section="maintenance" />}
      {tab === 'Loss / Disposal' && <>
        <Fields values={ [['Register state', asset.status]] } />
        <Text style={styles.body}>Use Open loss / incident case or Propose disposal in Asset actions below. A complete selected-road case listing is not loaded here; this does not establish that the asset is clear of cases.</Text>
      </>}
      {tab === 'Documents' && <>
        <Result {...documents} count={documents.data?.length} empty="No evidence files were returned." />
        {documents.data?.slice(0, 50).map((record, index) => <View key={text(record.id, String(index))} style={ui.record}><Fields values={[
          ['Filename', record.original_filename], ['Kind', record.kind], ['Status', record.status], ['Content type', record.content_type],
          ['Size (bytes)', record.size_bytes], ['Stored', date(record.stored_at)], ['SHA-256', record.sha256],
        ]} /></View>)}
        {!!documents.data && documents.data.length > 50 && <Text style={styles.body}>Showing the 50 most recent evidence files.</Text>}
        <Text style={styles.body}>Use Add original evidence in Asset actions to capture or attach files. Each upload is checked against its original SHA-256 before it becomes Stored.</Text>
      </>}
      {tab === 'History' && <>
        {!asset.events.length && <Text style={styles.body}>No audit events were returned.</Text>}
        {asset.events.map((record, index) => <View key={String(index)} style={ui.record}><Fields values={ [['Event', record.event_type], ['Occurred', date(record.occurred_at)]] } /></View>)}
        <Text style={styles.body}>The service returns up to 100 recent audit events; this may not be the complete history.</Text>
      </>}
    </Card>
    {!readOnly&&(tab==='Overview'||tab==='History')&&<Asset360LinkedRecords key={token+asset.id} asset={asset} token={token}/>}
    {!readOnly&&<Card title="Asset actions">
      <OriginalEvidence assetId={asset.id}/><Link href={{pathname:"/register-asset",params:{id:asset.id}}} style={styles.link}>Edit permitted asset fields</Link><AssetActions asset={asset} onChanged={onChanged} />
      <LifecycleActions asset={asset} onChanged={onChanged} />
    </Card>}
  </>;
}
function boolean(value: unknown) { return value === true ? 'Yes' : value === false ? 'No' : 'Not recorded'; }
const ui = StyleSheet.create({
  hero: { padding: 26, backgroundColor: '#e8f8f3', borderRadius: 21, gap: 10, borderWidth:1,borderColor:'#cfe5e0' },
  kicker: { color: '#08736f', fontWeight: '800', letterSpacing: 1.65, fontSize: 11 },
  heroTitle: { color: '#10383a', fontSize: 28, fontWeight: '700' }, heroText: { color: '#506e72', fontSize: 13, lineHeight: 23 },
  confidence: { color: '#146861', fontSize: 30, fontWeight: '700', marginTop: 8 },
  badge: { alignSelf: 'flex-start', backgroundColor: '#fff0cf', borderRadius: 6, padding: 8 }, badgeText: { color: '#604715', fontWeight: '700' },
  tabs: { gap: 22, paddingVertical: 6 }, tab: { paddingVertical: 14, paddingHorizontal:4, backgroundColor: '#fff', minHeight: 48, justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent' },
  activeTab: { borderBottomColor:'#007f83' }, tabText: { color: '#526e70', fontWeight: '600', fontSize: 13 }, activeTabText: { color: '#007f83' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 }, field: { flexGrow: 1, flexBasis: '44%', padding:17,borderWidth:1,borderColor:'#e1ece8',borderRadius:15,backgroundColor:'#fff' },
  label: { color: '#617b93', fontSize: 12, marginBottom: 5 }, value: { color: '#102a46', fontSize: 15, lineHeight: 24, fontWeight: '600' },
  record: { borderTopWidth: 1, borderColor: '#e2e9f0', paddingVertical: 14 },
});
