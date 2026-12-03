/* Road Network assessment-progress presentation only.
 * Never derive assessment completion from historical VCI/condition bands.
 * Missing status stays UNKNOWN (never silently counted as not assessed).
 */
const clean=value=>String(value??'').trim().toLowerCase().replace(/[_-]+/g,' ').replace(/\s+/g,' ');
export const NETWORK_PROGRESS_COLORS=Object.freeze({
 assessed:'#16A34A',
 not_assessed:'#FACC15',
 unknown:'#94A3B8'
});
export const NETWORK_SURFACE_COLORS=Object.freeze({
 block:'#2563EB',
 flex:'#990000',
 earth:'#6B7280',
 gravel:'#F97316',
 other:'#CBD5E1'
});
export function assessmentProgress(road){
 const raw=road?.assessmentProgress??road?.original?.assessmentProgress;
 if(raw==='assessed'||raw==='not_assessed')return raw;
 return 'unknown';
}
export function networkSurface(road){
 const meta=road?.meta||road?.domain_metadata||road?.domainMetadata||{};
 const original=road?.original||road||{};
 // The original CDM GIS import and the RRAMS recovery retain TMH18 codes.
 // Edge assessment-progress enrichment may supply an empty current subtype,
 // so fall back to the separate server-provided historical source code.
 const subtype=clean(meta.roadSurfaceSubtype||meta.sourceSurfaceType||
  meta.tmh18?.surfaceType||meta.unverifiedLegacyGisSourceRecord?.tmh18?.surfaceType||
  original.roadSurfaceSubtype||original.surface_subtype);
 const main=clean(meta.roadSurface??original.surface??original.roadSurface);
 const value=subtype||main;
 if(/\bblock\b|\bbloc\b/.test(value))return 'block';
 if(/\bflex\b|\bflexible\b/.test(value))return 'flex';
 if(/\bearth\b/.test(value))return 'earth';
 if(/\bgravel\b|\bgrav\b|\bashfield\b|\breflect\b|\block\b/.test(value))return 'gravel';
 // Concrete, generic paved and unknown surfaces require their own classification:
 // never mislabel them as flex or block pavement.
 return 'other';
}
export function networkRoadStyle(road){
 const progress=assessmentProgress(road);
 const material=networkSurface(road);
 return {
  progress,material,
  outer:NETWORK_PROGRESS_COLORS[progress],
  // Surface is independent of whether a TMH 9 assessment has been saved.
  // Only the outer stroke communicates the assessor's verified progress.
  inner:NETWORK_SURFACE_COLORS[material]
 };
}

/* A broad "Paved"/"Gravel" category alone is not evidence of FLEX/GRAV. */
export function networkSubtypeKey(road){
 const meta=road?.meta||road?.domain_metadata||road?.domainMetadata||{};
 const original=road?.original||road||{};
 const code=clean(meta.roadSurfaceSubtype||meta.sourceSurfaceType||
  meta.tmh18?.surfaceType||meta.unverifiedLegacyGisSourceRecord?.tmh18?.surfaceType||
  original.roadSurfaceSubtype||original.surface_subtype);
 const broad=clean(meta.roadSurface||original.surface||original.roadSurface);
 const paved=/^(paved|sealed)$/.test(broad),unpaved=/^(gravel|unpaved)$/.test(broad);
 if(paved){
  if(code.startsWith('flex')||['bituminous','asphalt','asphaltic'].includes(code))return 'flex';
  if(code.startsWith('block')||code==='bloc')return 'block';
  if(code.startsWith('concrete')||['cjp','djp','crc','utcp'].includes(code))return 'concrete';
  return 'paved_unclassified';
 }
 if(unpaved){
  if(code.startsWith('gravel')||code==='grav')return 'gravel';
  if(code.startsWith('earth')||code==='sand')return 'earth';
  return 'gravel_unclassified';
 }
 return 'other_unclassified';
}
export function matchesNetworkSurfaceFilter(road,surfaceFilter='all',subtypeFilter='all'){
 const key=networkSubtypeKey(road);
 if(surfaceFilter==='paved'&&!['flex','block','concrete','paved_unclassified'].includes(key))return false;
 if(surfaceFilter==='gravel'&&!['gravel','earth','gravel_unclassified'].includes(key))return false;
 return subtypeFilter==='all'||subtypeFilter===key;
}
