export type Coordinate = { latitude: number; longitude: number };
export type MapRegion = Coordinate & { latitudeDelta: number; longitudeDelta: number };
export type MapGps = Coordinate & { accuracy: number | null; capturedAt?: unknown };
export type RoadMapProps = { geometry: unknown; gps: MapGps | null; title: string };

function numeric(value: unknown): number | null {
  if (value == null || typeof value === 'boolean' || value === '') return null;
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(n) ? n : null;
}
// Same operational bounds used by the website's asset360Geo().
export function inRoadMapArea(point: Coordinate): boolean {
  return point.longitude >= 16 && point.longitude <= 34 && point.latitude >= -36 && point.latitude <= -21;
}
export function parseRoadGeometry(value: unknown) {
  const record = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
  if (value == null) return { lines: [] as Coordinate[][], invalid: false };
  const candidates = record?.type === 'LineString' ? [record.coordinates] : record?.type === 'MultiLineString' && Array.isArray(record.coordinates) ? record.coordinates : null;
  if (!candidates) return { lines: [] as Coordinate[][], invalid: true };
  const lines: Coordinate[][] = [];
  let invalid = candidates.length > 50, vertexCount = 0;
  for (const candidate of candidates.slice(0, 50)) {
    if (!Array.isArray(candidate) || candidate.length < 2 || candidate.length > 10000 || vertexCount + candidate.length > 50000) { invalid = true; continue; }
    const line: Coordinate[] = [];
    for (const pair of candidate) {
      if (!Array.isArray(pair) || pair.length < 2) break;
      const longitude = numeric(pair[0]), latitude = numeric(pair[1]);
      if (longitude == null || latitude == null || !inRoadMapArea({ latitude, longitude })) break;
      line.push({ latitude, longitude });
    }
    if (line.length !== candidate.length) { invalid = true; continue; }
    lines.push(line); vertexCount += line.length;
  }
  return { lines, invalid: invalid || lines.length === 0 };
}
export function regionForCoordinates(points: Coordinate[]): MapRegion | null {
  if (!points.length) return null;
  let south = Infinity, north = -Infinity, west = Infinity, east = -Infinity;
  for (const point of points) {
    south = Math.min(south, point.latitude); north = Math.max(north, point.latitude);
    west = Math.min(west, point.longitude); east = Math.max(east, point.longitude);
  }
  return { latitude: (south + north) / 2, longitude: (west + east) / 2, latitudeDelta: Math.max(0.004, (north - south) * 1.3), longitudeDelta: Math.max(0.004, (east - west) * 1.3) };
}
export function mapScene(geometry: unknown, gps: MapGps | null) {
  const parsed = parseRoadGeometry(geometry);
  const visibleGps = gps && inRoadMapArea(gps) ? gps : null;
  const roadPoints = parsed.lines.flat();
  // Fit the road, not a distant observation. GPS never becomes synthetic road geometry.
  const fitPoints = roadPoints.length ? roadPoints : visibleGps ? [visibleGps] : [];
  return { ...parsed, gps: visibleGps, gpsOmitted: !!gps && !visibleGps, fitPoints, region: regionForCoordinates(fitPoints) };
}
export function geometryPreview(lines: Coordinate[][], gps: MapGps | null) {
  const points = lines.flat();
  if (gps) points.push(gps);
  if (!points.length) return { paths: [] as string[], gps: null as { x: number; y: number } | null };
  const mercator = (point: Coordinate) => ({ x: point.longitude, y: Math.log(Math.tan(Math.PI / 4 + point.latitude * Math.PI / 360)) * 180 / Math.PI });
  const projected = points.map(mercator);
  let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
  for (const point of projected) { west = Math.min(west, point.x); east = Math.max(east, point.x); south = Math.min(south, point.y); north = Math.max(north, point.y); }
  const scale = Math.min(700 / Math.max(0.0001, east - west), 260 / Math.max(0.0001, north - south));
  const xy = (point: Coordinate) => { const p = mercator(point); return { x: 400 + (p.x - (west + east) / 2) * scale, y: 160 - (p.y - (south + north) / 2) * scale }; };
  return { paths: lines.map(line => line.map(point => { const p = xy(point); return p.x.toFixed(2) + ',' + p.y.toFixed(2); }).join(' ')), gps: gps ? xy(gps) : null };
}
