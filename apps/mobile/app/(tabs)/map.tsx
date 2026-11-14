import { useCallback, useMemo } from 'react';
import { Link } from 'expo-router';
import { ActivityIndicator, Text } from 'react-native';
import type { Asset360 } from '../../src/api';
import { Action, Card, Page, styles } from '../../src/components';
import { api, useSession } from '../../src/session';
import { useRemote } from '../../src/use-remote';
import { observedPosition } from '../../src/asset360-format';
import RecordedRoadMap from '../../src/recorded-road-map';

function SelectedRoadMap({ asset }: { asset: Asset360 }) {
  const gps = useMemo(() => observedPosition(asset), [asset]);
  return <Card title={asset.name}>
    <Text style={styles.body}>{asset.asset_tag} · {asset.verification_status}</Text>
    <RecordedRoadMap geometry={asset.domain_metadata.geometry} gps={gps} title={asset.name} />
    <Link href={{ pathname: '/road/[id]', params: { id: asset.id } }} style={styles.link}>Open Asset360 →</Link>
  </Card>;
}
function LoadMap({ id, token }: { id: string; token: string }) {
  const load = useCallback((signal: AbortSignal) => api.asset360(token, id, signal), [token, id]);
  const result = useRemote(JSON.stringify([token, id, 'map']), token, load);
  return <>
    {result.loading && <ActivityIndicator accessibilityLabel="Loading selected road map" />}
    {!!result.error && <Card title="Could not load this road"><Text accessibilityRole="alert" style={styles.error}>{result.error}</Text><Action label="Try again" onPress={result.retry} /></Card>}
    {result.data && <SelectedRoadMap asset={result.data} />}
  </>;
}
export default function MapScreen() {
  const { session, selectedRoad } = useSession();
  return <Page title="Road map" description="The road selected in your register, using its recorded centreline and field GPS." notice="Live selected road · Read-only map">
    {selectedRoad && session ? <LoadMap key={session.sessionToken + selectedRoad.id} id={selectedRoad.id} token={session.sessionToken} /> : <Card title="Choose a road to map"><Text style={styles.body}>Open a road from the register, then return here to view its recorded map.</Text></Card>}
    <Link href="/network-map" style={styles.link}>Open full road network and GIS</Link>
    <Link href="/roads" style={styles.link}>Choose another road →</Link>
  </Page>;
}