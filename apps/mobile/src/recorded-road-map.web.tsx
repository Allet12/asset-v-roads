import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Action, styles } from './components';
import { geometryPreview, mapScene, type RoadMapProps } from './map-geometry';

export default function RecordedRoadMap({ geometry, gps, title }: RoadMapProps) {
  const scene = useMemo(() => mapScene(geometry, gps), [geometry, gps]);
  const preview = useMemo(() => geometryPreview(scene.lines, scene.gps), [scene]);
  const [zoom, setZoom] = useState(1);
  if (!scene.region) return <Text style={styles.body}>{scene.gpsOmitted ? 'Recorded GPS is outside the supported South African map area.' : scene.invalid ? 'Recorded geometry cannot be displayed.' : 'No recorded road centreline or field GPS is linked to this record.'}</Text>;
  const width = 800 / zoom, height = 320 / zoom;
  return <View style={{ gap: 12 }}>
    <svg viewBox={`${400 - width / 2} ${160 - height / 2} ${width} ${height}`} width="100%" height={320} role="img" aria-label={title + ' recorded geometry preview'} style={{ background: '#edf5f1', borderRadius: 12 }}>
      {Array.from({ length: 17 }, (_, i) => <line key={'x' + i} x1={i * 50} y1={0} x2={i * 50} y2={320} stroke="#d6e8df" />)}
      {preview.paths.map((points, i) => <polyline key={'outline' + i} points={points} fill="none" stroke="white" strokeWidth={9} strokeLinejoin="round" strokeLinecap="round" />)}
      {preview.paths.map((points, i) => <polyline key={i} points={points} fill="none" stroke="#009b9b" strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />)}
      {preview.gps && <circle cx={preview.gps.x} cy={preview.gps.y} r={7} fill="#2563eb" stroke="white" strokeWidth={2} />}
    </svg>
    <Text style={styles.body}>Recorded geometry preview. Turquoise is the road centreline; blue is field GPS. Open the iPhone app for the interactive street and satellite basemap.</Text>
    {scene.invalid && <Text style={styles.error}>Some geometry is invalid or exceeds display limits and is not shown.</Text>}
    <Action label="Zoom in" onPress={() => setZoom(value => Math.min(8, value * 1.5))} />
    <Action label="Fit geometry" onPress={() => setZoom(1)} />
  </View>;
}
