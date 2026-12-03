/* AVR Unified GIS read-only projection helpers. No database or map-provider dependency.
 * Projection only: retains original raw records and never infers missing coordinates.
 */
export const position = (lat, lon) =>
  Number.isFinite(lat) && Number.isFinite(lon) && lat >= -36 && lat <= -21 && lon >= 16 && lon <= 34;
export const coordinate = pair => Array.isArray(pair) && pair.length >= 2 &&
  position(Number(pair[1]), Number(pair[0]));
export function normalize(raw) {
  const m = raw?.domainMetadata || raw?.domain_metadata || raw?.meta || {};
  const latitude = raw?.lat ?? raw?.last_latitude ?? m.latitude;
  const longitude = raw?.lon ?? raw?.last_longitude ?? m.longitude;
  const lat = latitude == null || latitude === '' ? null : Number(latitude);
  const lon = longitude == null || longitude === '' ? null : Number(longitude);
  const profile = String(raw?.profile || raw?.capture_profile || '');
  return {
    id: String(raw?.id || raw?.roadId || raw?.asset_tag || raw?.tag || ''),
    tag: String(raw?.tag || raw?.asset_tag || raw?.roadId || ''),
    name: String(raw?.name || ''),
    profile,
    lat: position(lat, lon) ? lat : null,
    lon: position(lat, lon) ? lon : null,
    meta: m,
    state: String(raw?.state || raw?.verification_status || ''),
    condition: String(raw?.condition || m.condition || m.vciBand || ''),
    traffic: m.trafficVolume ?? m.aadt ?? m.trafficCount ?? null,
    risk: Number(raw?.risk ?? raw?.risk_score ?? m.riskScore ?? 0),
    photos: Array.isArray(raw?.photos) ? raw.photos.length :
      Array.isArray(raw?.evidencePhotos) ? raw.evidencePhotos.length :
      Array.isArray(m.photos) ? m.photos.length : 0,
    original: raw
  };
}
export function segments(asset) {
  const g = asset?.meta?.geometry;
  if(!g || !['road-linear','civil-structure'].includes(asset.profile))return [];
  const lines = g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[];
  return lines.filter(line => Array.isArray(line)&&line.length>=2&&line.length<=10000&&line.every(coordinate))
    .map(line => line.map(p => ({lat:Number(p[1]),lng:Number(p[0])})));
}
export function inside(lat,lng,bounds) {
  if(!position(lat,lng))return false;
  if(!bounds)return true;
  const sw=bounds.getSouthWest?.(),ne=bounds.getNorthEast?.();
  if(!sw||!ne)return true;
  const south=sw.lat(),north=ne.lat(),west=sw.lng(),east=ne.lng();
  if(![south,north,west,east].every(Number.isFinite))return true;
  return lat>=south&&lat<=north&&(west<=east?(lng>=west&&lng<=east):(lng>=west||lng<=east));
}
export function visible(asset,bounds) {
  if(asset.lat!==null && inside(asset.lat,asset.lon,bounds))return true;
  return segments(asset).some(line => line.some(p => inside(p.lat,p.lng,bounds)));
}
export function surface(asset) {return String(asset.meta?.roadSurface||asset.original?.surface||'').toLowerCase();}
/** Shared historical source / TMH condition legend. Never turn missing source data into a rating. */
export const ROAD_CONDITION_COLORS=Object.freeze({
 'very good':'#16A34A',good:'#84CC16',fair:'#FACC15',
 poor:'#F97316','very poor':'#DC2626','not assessed':'#94A3B8',
 unknown:'#94A3B8'
});
export function conditionColor(asset) {
 const raw=String(asset?.condition||'').trim().toLowerCase().replace(/[_-]+/g,' ').replace(/\s+/g,' ');
 return ROAD_CONDITION_COLORS[raw]||ROAD_CONDITION_COLORS.unknown;
}
export const defaultLayers = Object.freeze({
  roads:true, structures:true, gps:true, boundaries:true,
  condition:false, traffic:false, photos:false
});
export function applicable(asset,layers) {
  if(asset.profile==='road-linear')return !!layers.roads;
  if(asset.profile==='civil-structure')return !!layers.structures;
  return !!layers.gps;
}
export function stableKey(a) {return a.id||a.tag;}
export function mergePage(existing,rows,cap=3000) {
  const result = [...existing],seen=new Set(existing.map(stableKey).filter(Boolean));
  for(const raw of rows||[]){
    if(result.length>=cap)break;
    const asset=normalize(raw),key=stableKey(asset);
    if(!key||seen.has(key))continue;
    seen.add(key);result.push(asset);
  }
  return result;
}
