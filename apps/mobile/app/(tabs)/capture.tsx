import { AssessmentFlows } from '../../src/assessment-flows';
import { useCallback } from 'react';
import { Link } from 'expo-router';
import { ActivityIndicator, Text } from 'react-native';
import { Action, Card, Page, styles } from '../../src/components';
import { api, useSession } from '../../src/session';
import { useRemote } from '../../src/use-remote';
import { AssetActions } from '../../src/asset-actions';
import { LifecycleActions } from '../../src/lifecycle-actions';

function SelectedCapture({ id, token }: { id: string; token: string }) {
  const load = useCallback((signal: AbortSignal) => api.asset360(token, id, signal), [token, id]);
  const result = useRemote(JSON.stringify([token, id, 'capture']), token, load);
  return <>
    {result.loading && <ActivityIndicator accessibilityLabel="Loading selected asset" />}
    {!!result.error && <Card title="Could not load this road"><Text accessibilityRole="alert" style={styles.error}>{result.error}</Text><Action label="Try again" onPress={result.retry} /></Card>}
    {result.data && <Card title={result.data.name}><Text style={styles.body}>{result.data.asset_tag}</Text><AssetActions asset={result.data} onChanged={result.retry} /><LifecycleActions asset={result.data} onChanged={result.retry} /><AssessmentFlows asset={result.data} /></Card>}
  </>;
}
export default function Capture() {
  const { session, selectedRoad } = useSession();
  return <Page title="Field capture" description="Verify the selected road, retain original evidence and record fresh device GPS." notice="Live workspace Ã‚Â· Actions follow your assigned role">
    {session && selectedRoad ? <SelectedCapture key={session.sessionToken + selectedRoad.id} id={selectedRoad.id} token={session.sessionToken} /> : <Card title="Choose a road first"><Text style={styles.body}>Select the road or structure in the register before starting a field action.</Text></Card>}
    <Link href="/assessments" style={styles.link}>Saved assessments and amendments</Link>
    <Link href="/offline" style={styles.link}>Recover encrypted drafts</Link>
    <Link href="/roads" style={styles.link}>Choose a road or structure Ã¢â€ â€™</Link>

  </Page>;
}
