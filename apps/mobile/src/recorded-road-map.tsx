import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polyline, Circle } from 'react-native-maps';
import { Action, styles } from './components';
import { mapScene, type RoadMapProps } from './map-geometry';

export default function RecordedRoadMap({ geometry, gps, title }: RoadMapProps) {
  const scene = useMemo(() => mapScene(geometry, gps), [geometry, gps]);
  const map = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const [laidOut, setLaidOut] = useState(false);
  const [satellite, setSatellite] = useState(false);
  const fit = useCallback(() => {
    if (!ready || !laidOut || !map.current || !scene.region) return;
    if (scene.fitPoints.length > 1) map.current.fitToCoordinates(scene.fitPoints, { edgePadding: { top: 42, right: 42, bottom: 42, left: 42 }, animated: true });
    else map.current.animateToRegion(scene.region, 350);
  }, [scene, ready, laidOut]);
  useEffect(() => { fit(); }, [fit]);
  if (!scene.region) return <View style={ui.empty}>
    <Text style={styles.cardTitle}>No recorded map position</Text>
    <Text style={styles.body}>{scene.invalid ? 'The recorded road geometry cannot be displayed. No usable road centreline or field GPS is available.' : 'No road centreline or observed field GPS is linked to this record.'}</Text>
    {scene.gpsOmitted && <Text style={styles.error}>The recorded field GPS is outside the supported South African map area.</Text>}
    <Text style={styles.body}>Location names alone are not used to invent a road position.</Text>
  </View>;
  return <View style={ui.root}>
    <View style={ui.canvas} onLayout={() => setLaidOut(true)}>
      <MapView ref={map} style={ui.map} initialRegion={scene.region} mapType={satellite ? 'satellite' : 'standard'} onMapReady={() => setReady(true)} showsCompass showsScale showsUserLocation={false} toolbarEnabled={false} accessibilityLabel={title + ' recorded road map'}>
        {scene.lines.map((line, index) => <Polyline key={'outline-' + index} coordinates={line} strokeColor="#ffffff" strokeWidth={9} zIndex={2} />)}
        {scene.lines.map((line, index) => <Polyline key={'road-' + index} coordinates={line} strokeColor="#009b9b" strokeWidth={5} zIndex={3} />)}
        {scene.gps && <Marker coordinate={scene.gps} title="Observed field GPS" description="Recorded verification observation; separate from the road centreline" pinColor="#2563eb" />}
        {scene.gps && scene.gps.accuracy != null && scene.gps.accuracy > 0 && scene.gps.accuracy <= 10000 && <Circle center={scene.gps} radius={scene.gps.accuracy} strokeColor="#2563eb" fillColor="rgba(37,99,235,0.12)" />}
      </MapView>
    </View>
    <Text accessibilityLiveRegion="polite" style={styles.body}>{scene.lines.length ? 'Turquoise: recorded road centreline. Blue marker: observed field GPS, when available.' : 'Observed field GPS shown. No road centreline is recorded.'}</Text>
    {scene.invalid && <Text style={styles.error}>Some geometry is invalid or exceeds display limits and is not shown.</Text>}
    {scene.gpsOmitted && <Text style={styles.error}>The field GPS reading is outside the supported South African map area and is not shown.</Text>}
    <View style={ui.controls}><View style={ui.control}><Action label={scene.lines.length ? 'Fit road' : 'Fit GPS'} onPress={fit} disabled={!ready} /></View><View style={ui.control}><Action label={satellite ? 'Street map' : 'Satellite'} onPress={() => setSatellite(value => !value)} /></View></View>
    {scene.lines.length > 0 && scene.gps && <Action label="Show recorded field GPS" onPress={() => { if (scene.gps) map.current?.animateToRegion({ ...scene.gps, latitudeDelta: 0.008, longitudeDelta: 0.008 }, 350); }} />}
    <Text style={ui.caption}>Recorded geometry and field GPS are separate evidence. Map display does not establish survey accuracy or engineering approval.</Text>
  </View>;
}
const ui = StyleSheet.create({
  map: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  root: { gap: 12 }, canvas: { height: 360, borderRadius: 12, overflow: 'hidden', backgroundColor: '#e3eeea' },
  empty: { minHeight: 200, backgroundColor: '#edf5f1', borderRadius: 12, padding: 18, justifyContent: 'center', gap: 12 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, control: { flexGrow: 1, flexBasis: '40%' },
  caption: { color: '#60766b', fontSize: 13, lineHeight: 20 },
});
