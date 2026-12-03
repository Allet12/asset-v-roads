/* Read-only Asset V network register exports. RRAMS columns match
 * SOFTWARE-DONS/Riskgrid-RRAM/lib/rrams/road-csv.ts (roadCsvColumns).
 * No invented measurements, engineering approvals, or database writes. */
export const RRAMS_CSV_COLUMNS=Object.freeze([
 'id','name','municipality','ward','village','surface','surfaceSubtype','lengthKm','widthM',
 'classification','proclaimed','functionalClass',
 'tmh18_route','tmh18_routeSeq','tmh18_rddaId','tmh18_authRoadId','tmh18_sadcRoute',
 'tmh18_direction','tmh18_startDesc','tmh18_endDesc','tmh18_gisLinkId',
 'tmh18_validFrom','tmh18_status','tmh18_surfaceType','tmh18_roadType',
 'tmh18_lanes','tmh18_shoulders','tmh18_baseDate','tmh18_surfaceDate',
 'tmh18_terrain','tmh18_districtCode','tmh18_municipalityCode',
 'tmh18_responsibleAuthority','tmh18_segmentStatus','geometry'
]);
export const RRAMS_CSV_MAX_ROWS=5000;
export const RRAMS_CSV_MAX_BYTES=9_000_000; // RRAMS UI rejects CSVs over 10 MB
const encoder=new TextEncoder();
const n=v=>{
 if(v===null||v===undefined||v==='')return null;
 if(typeof v!=='string'&&typeof v!=='number')return null;
 const s=String(v).trim();
 if(!/^-?(?:\d+\.?\d*|\.\d+)$/.test(s))return null;
 const x=Number(s);return Number.isFinite(x)?x:null;
};
const txt=v=>v===null||v===undefined?'':String(v).trim();
const badFormula=s=>/^\s*[=+@]/.test(s)||/^\s*-(?!\d+(?:\.\d+)?$)/.test(s);
const placeholder=s=>/^(?:—|-|unknown|unnamed asset|not recorded|n\/a)$/i.test(s);
const safeHuman=v=>{
 const s=txt(v).replace(/[\r\n]+/g,' ');
 return badFormula(s)?"'"+s:s;
};
function csvCell(value,spreadsheetSafe=false){
 const s=spreadsheetSafe?safeHuman(value):txt(value);
 return '"'+s.replace(/"/g,'""')+'"';
}
export function formatCsv(rows,{spreadsheetSafe=false}={}){
 return '\uFEFF'+rows.map(row=>row.map(v=>csvCell(v,spreadsheetSafe)).join(',')).join('\r\n')+'\r\n';
}
export const NETWORK_DISPLAY_COLUMNS=Object.freeze([
 'Road ID','Road name','Municipality','Ward','Village or settlement','Road surface','Surface subcategory',
 'Measured length (km)','Measured width (m)','Start chainage (km)','End chainage (km)',
 'RCAM functional class','Road classification','Proclamation status',
 'Road reference','Legacy road ID','Verification state','Register owner',
 'RRAMS road ID','RRAMS source version','RRAMS updated at','Last GPS latitude',
 'Last GPS longitude','Geometry (GeoJSON)','RRAMS CSV preflight'
]);
const metaOf=a=>a?.domainMetadata||a?.raw?.domain_metadata||{};
function geometryOf(m){
 if(m.geometry===undefined||m.geometry===null||m.geometry==='')return {value:null};
 let g=m.geometry;
 if(typeof g==='string'){try{g=JSON.parse(g)}catch{return {error:'Geometry is not valid GeoJSON JSON'}}}
 if(!g||g.type!=='LineString'||!Array.isArray(g.coordinates)||g.coordinates.length<2||g.coordinates.length>5000||
    !g.coordinates.every(p=>Array.isArray(p)&&p.length===2&&p.every(x=>typeof x==='number'&&Number.isFinite(x))&&
      p[0]>=-180&&p[0]<=180&&p[1]>=-90&&p[1]<=90))
   return {error:'Geometry must be a WGS84 LineString with 2–5,000 valid longitude/latitude vertices'};
 return {value:g};
}
const functionalClasses=new Set([
 'R1','R2','R3','R4','R4B','R5','R5B','R6B','R7B','R7C','R7D','R7E','R7F','R7G','R7H',
 'U1','U2','U3','U4a','U4b','U5a','U5b','U6a','U6b','R6','U4','U5','U6','Unclassified'
]);
const surfaceTypes={FLEX:'Paved',CJP:'Paved',DJP:'Paved',CRC:'Paved',UTCP:'Paved',BLOC:'Paved',
 GRAV:'Gravel',EARTH:'Gravel',TRACK:'Gravel'};
const tmhNumbers=new Set(['routeSeq','lanes','shoulders']);
const tmhUpper=new Set(['rddaId','authRoadId','roadType']);
const tmhLimits={route:12,sadcRoute:12,startDesc:100,endDesc:100,gisLinkId:20,districtCode:6,municipalityCode:6,responsibleAuthority:5};
const tmhEnums={
 direction:['N','S','E','W'],status:['1','2','3','4'],segmentStatus:['1','2','3','4','5','6','7','8'],
 terrain:['F','R','M'],surfaceType:Object.keys(surfaceTypes)
};
function tmhErrors(k,v,surface){
 const s=txt(v);
 if(!s)return '';
 if(badFormula(s))return 'Unsafe spreadsheet expression in TMH 18 '+k;
 if(tmhNumbers.has(k)){
  const value=n(v),ranges={routeSeq:[0,999],lanes:[1,99],shoulders:[0,9]},[lo,hi]=ranges[k];
  if(value===null||!Number.isInteger(value)||value<lo||value>hi)return 'Invalid TMH 18 '+k;
 }
 if(tmhLimits[k]!==undefined&&(s.length>tmhLimits[k]||/[;\r\n]/.test(s)))return 'Invalid TMH 18 '+k;
 if(tmhEnums[k]&&!tmhEnums[k].includes(s))return 'Invalid TMH 18 '+k;
 if(k==='surfaceType'&&surfaceTypes[s]!==surface)return 'TMH 18 surfaceType does not match observed road surface';
 if(k==='validFrom'||k==='baseDate'||k==='surfaceDate'){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||Number.isNaN(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)return 'Invalid TMH 18 date '+k;
 }
 if(k==='roadType'&&!/^(S2U|S2P|N2U|N2P|D\dP)$/.test(s))return 'Invalid TMH 18 roadType';
 if(k==='rddaId'&&!/^(?:[NR]\d{5}[NESW]|0000000)$/.test(s))return 'Invalid TMH 18 rddaId';
 if(k==='authRoadId'&&!/^(NR|RR|TR|MR|DR|OP)[0-9A-Z]{5}$/.test(s))return 'Invalid TMH 18 authRoadId';
 return '';
}
export function roadForRrams(a){
 const m=metaOf(a),issues=[];
 const id=txt(m.rrams?.roadId||m.rramsRoadId||a.tag);
 const name=txt(a.name),municipality=txt(m.municipality);
 const surface=txt(m.roadSurface),surfaceSubtype=txt(m.roadSurfaceSubtype);
 const start=n(m.startKm),end=n(m.endKm);
 const length=n(m.lengthKm)??(start!==null&&end!==null&&end>start?end-start:null);
 const width=n(m.widthM);
 const functionalClass=txt(m.functionalClass),classification=txt(m.classification);
 const proclaimed=txt(m.proclaimed)||'Unverified';
 const ward=txt(m.ward),village=txt(m.village);
 if(!id||placeholder(id)||id.length>40||/[\u0000-\u001f\u007f]/.test(id))issues.push('Missing or invalid original road ID (maximum 40 characters)');
 if(!name||placeholder(name)||name.length>150)issues.push('Road name is missing or exceeds 150 characters');
 if(!municipality||placeholder(municipality)||municipality.length>150)issues.push('Municipality is missing or exceeds 150 characters');
 if(!['Paved','Gravel'].includes(surface))issues.push('Road surface must be explicitly observed as Paved or Gravel');
 const subtypes=surface==='Gravel'?['Gravel Road','Earth Road','Earth','Ashfield','Reflect','Lock']:surface==='Paved'?['Flexible Pavement','Block pavement','Concrete pavement','Block Paved','Flex Pave','Concrete']:[];
 if(surfaceSubtype&&!subtypes.includes(surfaceSubtype))issues.push('Road surface subtype does not match Paved or Gravel');
 if(length===null||length<=0||length>1000)issues.push('Measured length must be greater than 0 and at most 1,000 km');
 if(width===null||width<=0||width>100)issues.push('Measured carriageway width must be greater than 0 and at most 100 m');
 if(ward.length>40||village.length>100||classification.length>100)issues.push('Ward, village or classification exceeds RRAMS field limits');
 if(!['Proclaimed','Unproclaimed','Unverified'].includes(proclaimed))issues.push('Invalid proclamation status');
 if(functionalClass&&!functionalClasses.has(functionalClass))issues.push('Functional class does not match RRAMS RCAM codes');
 for(const s of [id,name,municipality,ward,village,classification,functionalClass,proclaimed]){
  if(badFormula(s)){issues.push('Unsafe spreadsheet expression in a road text field');break}
 }
 const geom=geometryOf(m);if(geom.error)issues.push(geom.error);
 const tmh=m.tmh18&&typeof m.tmh18==='object'?m.tmh18:{};
 const row={id,name,municipality,ward,village,surface,surfaceSubtype,lengthKm:length,widthM:width,
   classification,proclaimed,functionalClass,geometry:geom.value??null};
 for(const c of RRAMS_CSV_COLUMNS.filter(x=>x.startsWith('tmh18_'))){
  const k=c.slice(6),v=tmh[k];
  const err=tmhErrors(k,v,surface);if(err)issues.push(err);
  row[c]=v===undefined||v===null?'':tmhUpper.has(k)?txt(v).toUpperCase():txt(v);
 }
 // A malformed stored TMH 18 object must not be silently discarded.
 if(m.tmh18!==undefined&&m.tmh18!==null&&(typeof m.tmh18!=='object'||Array.isArray(m.tmh18)))
  issues.push('Stored TMH 18 data is malformed');
 return {row,issues};
}
export function networkDisplayRow(a,check){
 const m=metaOf(a);
 const geometry=m.geometry===null||m.geometry===undefined?'':typeof m.geometry==='string'?m.geometry:JSON.stringify(m.geometry);
 const v=check?.row||roadForRrams(a).row;
 return [v.id,a.name,v.municipality,m.ward??'',m.village??'',m.roadSurface??'',m.roadSurfaceSubtype??'',
   m.lengthKm??'', // measured GPS distance only; chainage is a separate source field
   m.widthM??'',m.startKm??'',m.endKm??'',m.functionalClass??'',
   m.classification??'',m.proclaimed??'',a.serial==='—'?'':a.serial,
   m.legacyRegisterId??'',a.state??'',m.registerSource??'Asset V',
   m.rrams?.roadId??m.rramsRoadId??'',m.rrams?.version??'',m.rrams?.updatedAt??'',
   a.lat??'',a.lon??'',geometry,check?.issues?.length?check.issues.join('; '):'Ready for RRAMS CSV preflight'];
}
function batches(header,rows,slug,maxRows=RRAMS_CSV_MAX_ROWS,spreadsheetSafe=false){
 const files=[];let batch=[],bytes=encoder.encode(formatCsv([header])).length;
 const flush=()=>{
  if(!batch.length)return;
  files.push({name:slug+'-'+String(files.length+1).padStart(3,'0')+'.csv',bytes:encoder.encode(formatCsv([header,...batch],{spreadsheetSafe}))});
  batch=[];bytes=encoder.encode(formatCsv([header])).length;
 };
 for(const row of rows){
  const length=encoder.encode(formatCsv([row],{spreadsheetSafe})).length;
  if(length+encoder.encode(formatCsv([header])).length>RRAMS_CSV_MAX_BYTES)throw Error('A single register row exceeds the safe CSV file limit.');
  if(batch.length>=maxRows||bytes+length>RRAMS_CSV_MAX_BYTES)flush();
  batch.push(row);bytes+=length;
 }
 flush();
 return files;
}

// Authoritative Inventory export. The human-readable files deliberately use
// different column contracts from the strict create-only RRAMS import CSV.
// Keep the true Asset V record identity and all observed metadata. Never
// fabricate unrecorded GPS length, location or engineering approval.
export const INVENTORY_ROAD_COLUMNS=Object.freeze([
 'Asset V record UUID','Asset V road tag',...NETWORK_DISPLAY_COLUMNS
]);
export const INVENTORY_STRUCTURE_COLUMNS=Object.freeze([
 'Asset V record UUID','Structure ID','Structure description','Asset class',
 'Municipality','Ward','Village or settlement','Related road asset UUID',
 'Structure type','Road reference','Location description','Road authority',
 'Verification state','Recorded condition','GPS latitude (WGS84)',
 'GPS longitude (WGS84)','Recorded length (km)','Recorded width (m)',
 'Register owner','Record revision'
]);
export function inventoryStructureRow(a){
 const m=metaOf(a);
 return [a.id??'',a.tag??'',a.name??'',a.cls==='Unclassified'?'':a.cls??'',
   m.municipality??'',m.ward??'',m.village??'',a.parentAssetId??m.parentRoadId??'',
   m.structureType??'',a.serial==='—'?'':a.serial??'',a.location==='Area name not recorded'?'':a.location??'',
   a.custodian==='Unassigned'?'':a.custodian??'',a.state??'',a.condition??'',
   a.lat??'',a.lon??'',m.lengthKm??'',m.widthM??'',
   m.registerSource??'Asset V',a.revision??''];
}
export function buildInventoryRegisterFiles(assets,{exportedAt=new Date().toISOString()}={}){
 if(!Array.isArray(assets)||!assets.length)throw Error('EMPTY_AUTHORISED_REGISTER');
 const roads=[],structures=[];
 for(const a of assets){
   if(a?.profile==='road-linear')roads.push(a);
   else if(a?.profile==='civil-structure')structures.push(a);
   else throw Error('UNEXPECTED_REGISTER_PROFILE');
 }
 const roadChecks=roads.map(roadForRrams);
 // The preflight status reports evidence readiness; it does not exclude a
 // road from the *human-readable* inventory.
 const roadRows=roads.map((a,i)=>[a.id??'',a.tag??'',...networkDisplayRow(a,roadChecks[i])]);
 const roadFiles=roadRows.length?batches(INVENTORY_ROAD_COLUMNS,roadRows,'road-register',5000,true):
   [{name:'road-register-001.csv',bytes:encoder.encode(formatCsv([INVENTORY_ROAD_COLUMNS],{spreadsheetSafe:true}))}];
 const structureRows=structures.map(inventoryStructureRow);
 const structureFiles=structureRows.length?batches(INVENTORY_STRUCTURE_COLUMNS,structureRows,'structures-register',5000,true):
   [{name:'structures-register-001.csv',bytes:encoder.encode(formatCsv([INVENTORY_STRUCTURE_COLUMNS],{spreadsheetSafe:true}))}];
 const entries=[...roadFiles,...structureFiles];
 const manifest={
  format:'ASSET_V_ROADS_INVENTORY_REGISTER_V1',
  exportedAt,source:'Asset V Roads',scope:'Authorised institutional road and structure register',
  totalRecords:assets.length,roadSegments:roads.length,structures:structures.length,
  roadRecordsRequiringRramsPreflightReview:roadChecks.filter(c=>c.issues.length).length,
  columns:{roads:[...INVENTORY_ROAD_COLUMNS],structures:[...INVENTORY_STRUCTURE_COLUMNS]},
  files:entries.map(e=>({name:e.name,bytes:e.bytes.length})),
  notes:[
   'The road and structure files are UTF-8 Excel-compatible CSV with CRLF line endings and protected spreadsheet text.',
   'Measured length (km) comes only from recorded lengthKm. Chainage is exported in separate columns and never substituted for measured distance.',
   'Blank cells mean unrecorded data; no GPS, engineering approval, VCI/VGI or maintenance outcome is inferred.',
   'These are human-readable inventory exports. RRAMS import requires the separate validated RRAMS-compatible package in Road Reports.'
  ]
 };
 return {entries,manifest};
}

export function buildRramsCsvPackage(assets,{exportedAt=new Date().toISOString()}={}){
 const valid=[],issues=[],checks=new Map(),ids=new Map();
 for(const a of assets){
  const id=roadForRrams(a).row.id;
  if(id)ids.set(id,(ids.get(id)||0)+1);
 }
 for(const a of assets){
  const result=roadForRrams(a);
  const id=result.row.id;
  if(id&&ids.get(id)>1)result.issues.push('Duplicate original RRAMS road ID appears '+ids.get(id)+' times; no record with this ID will be sent');
  checks.set(a.id,result);
  if(result.issues.length)issues.push([id,txt(a.tag),txt(a.name),result.issues.join('; ')]);
  else valid.push(RRAMS_CSV_COLUMNS.map(c=>c==='geometry'?(result.row.geometry?JSON.stringify(result.row.geometry):''):result.row[c]??''));
 }
 const csvFiles=batches(RRAMS_CSV_COLUMNS,valid,'rrams-road-import');
 const issueFiles=batches(['Original road ID','Asset V tag','Road name','Reasons not imported'],issues,'rrams-validation-issues',RRAMS_CSV_MAX_ROWS,true);
 const note={
  format:'ASSETV_RRAMS_ROAD_CSV_HANDOFF_V1',exportedAt,source:'Asset V Roads',
  totalRoads:assets.length,rramsCsvReady:valid.length,heldForCorrection:issues.length,
  files:csvFiles.map(x=>x.name),exceptions:issueFiles.map(x=>x.name),
  warning:'RRAMS is the master register. RRAMS CSV import ADDS NEW road IDs only and refuses existing IDs. Do not use CSV to overwrite approved RRAMS roads. No VCI, VGI, TMH approval, photo, or road geometry is invented.'
 };
 const entries=[...csvFiles,...issueFiles,
  {name:'rrams-export-manifest.json',bytes:encoder.encode(JSON.stringify(note,null,2)+'\n')}];
 return {entries,manifest:note,checks};
}
