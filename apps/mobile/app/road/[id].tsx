import { useCallback, useEffect } from 'react';
import { Link, Redirect, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Text } from 'react-native';
import { Action, Card, Page, styles } from '../../src/components';
import { api, useSession } from '../../src/session';
import { useRemote } from '../../src/use-remote';
import { Asset360View } from '../../src/asset360-view';

function RoadDetails({ id, token, mapFirst }: { id: string; token: string; mapFirst:boolean }) {
  const { selectedRoad, selectRoad } = useSession();
  const load = useCallback((signal: AbortSignal) => api.asset360(token, id, signal), [token, id]);
  const { data: asset, loading, error, retry } = useRemote(JSON.stringify([token, id, 'asset360']), token, load);
  useEffect(() => { if (asset && selectedRoad !== asset) selectRoad(asset); }, [asset, selectedRoad, selectRoad]);
  return <Page title="Asset360" description="Road identity, controls, financial records and evidence." notice="Live workspace · Field actions require your assigned permissions">
    <Link href="/roads" style={styles.link}>Back to Roads & Structures</Link>
    {loading && <ActivityIndicator accessibilityLabel="Loading Asset360" />}
    {!!error && <Card title="Could not load this asset"><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Action label="Try again" onPress={retry} /></Card>}
    {asset && <Asset360View initialTab={mapFirst?'Map':'Overview'} key={asset.id+String(mapFirst)} asset={asset} token={token} summary={selectedRoad} onChanged={retry} />}
  </Page>;
}
export default function RoadScreen() {
  const { id,section } = useLocalSearchParams<{ id: string;section?:string }>();
  const { session } = useSession();
  if (!session) return <Redirect href="/login" />;
  if (session.user.mustChangePassword) return <Redirect href="/change-password" />;
  return <RoadDetails key={session.sessionToken + id} id={typeof id === 'string' ? id : ''} token={session.sessionToken} mapFirst={section==='map'} />;
}
