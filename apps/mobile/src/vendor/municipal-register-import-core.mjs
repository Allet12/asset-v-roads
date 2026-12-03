/** Safe, road-only municipal source register CSV normalisation.
 * Import values are unverified historical statements, NEVER engineered results.
 * Shared unchanged between browser and Deno API.
 */
export const MUNICIPAL_IMPORT_FIELDS=Object.freeze([
 ['assetTag','Asset / road ID',true],
 ['name','Road or structure name',true],
 ['captureProfile','Asset type: road-linear or civil-structure',true],
 ['municipality','Local municipality',true],
 ['roadSurface','Paved or Gravel',false],
 ['widthM','Carriageway width (m)',false],
 ['startKm','Start chainage (km)',false],
 ['endKm','End chainage (km)',false],
 ['ward','Ward',false],
 ['village','Village / settlement',false],
 ['structureType','Road structure category',false],
 ['sourceReportedRCAM','Source RCAM class (unverified)',false],
 ['sourceReportedCondition','Source condition (unverified)',false],
 ['legacyRegisterId','Existing municipal register identifier',false]
]);
export const MUNICIPAL_IMPORT_HEADER=MUNICIPAL_IMPORT_FIELDS.map(x=>x[0]).join(',');
export const MUNICIPAL_IMPORT_MAX_ROWS=5000;
export const MUNICIPAL_IMPORT_CHUNK=100;
const headers={
 assetTag:['assetTag','asset tag','asset no','asset number','road id','road number','road reference','segment id','asset_id'],
 name:['name','description','road name','asset description','street name','structure name'],
 captureProfile:['captureProfile','asset type','asset category','type','record type','asset class'],
 municipality:['municipality','local municipality','local_municipality','municipal area','municipal name'],
 roadSurface:['roadSurface','surface','surface type','road type'],
 widthM:['widthM','width','road width','carriageway width','width metres'],
 startKm:['startKm','start chainage','from km','km from','chainage start'],
 endKm:['endKm','end chainage','to km','km to','chainage end'],
 ward:['ward','ward no','ward number'],
 village:['village','suburb','settlement','locality'],
 structureType:['structureType','structure category','bridge or culvert type'],
 sourceReportedRCAM:['sourceReportedRCAM','rcam','rcam class'],
 sourceReportedCondition:['sourceReportedCondition','condition','condition grade'],
 legacyRegisterId:['legacyRegisterId','legacy id','original id','previous register id']
};
const headerKey=x=>String(x).toLowerCase().replace(/[^a-z0-9]/g,'');
export function parseMunicipalCsv(text,{maxRows=MUNICIPAL_IMPORT_MAX_ROWS}={}){
 if(typeof text!=='string'||text.length>12000000)throw Error('CSV_MUST_BE_UNDER_12_MB');
 text=text.replace(/^\uFEFF/,'');
 const rows=[];let fields=[],field='',inside=false,afterQuote=false;
 for(let i=0;i<text.length;i++){
  const ch=text[i],next=text[i+1];
  if(inside){
   if(ch==='"'&&next==='"'){field+='"';i++}
   else if(ch==='"'){inside=false;afterQuote=true}
   else field+=ch;
  }else if(afterQuote){
   if(ch===','){fields.push(field);field='';afterQuote=false}
   else if(ch==='\n'||ch==='\r'){
    fields.push(field);field='';afterQuote=false;
    if(fields.some(x=>x.trim()))rows.push(fields);
    fields=[];if(ch==='\r'&&next==='\n')i++;
   }else if(ch!==' '&&ch!=='\t')throw Error('MALFORMED_CSV_AFTER_QUOTED_VALUE');
  }else if(ch==='"'&&field==='')inside=true;
  else if(ch==='"')throw Error('CSV_QUOTE_MUST_START_FIELD');
  else if(ch===','){fields.push(field);field=''}
  else if(ch==='\n'||ch==='\r'){
   fields.push(field);field='';
   if(fields.some(x=>x.trim()))rows.push(fields);
   fields=[];if(ch==='\r'&&next==='\n')i++;
  }else field+=ch;
  if(field.length>1000)throw Error('CSV_CELL_TOO_LONG');
  if(rows.length>maxRows+1)throw Error('CSV_ROW_LIMIT_EXCEEDED');
 }
 if(inside)throw Error('UNTERMINATED_CSV_QUOTE');
 fields.push(field);if(fields.some(x=>x.trim()))rows.push(fields);
 if(rows.length<2)throw Error('CSV_HEADER_AND_DATA_REQUIRED');
 if(rows.length>maxRows+1)throw Error('CSV_ROW_LIMIT_EXCEEDED');
 const actual=rows.shift().map(x=>x.trim()),seen=new Set();
 if(actual.length>100)throw Error('TOO_MANY_SOURCE_COLUMNS');
 for(const h of actual){
  const key=headerKey(h);
  if(!key||seen.has(key))throw Error('EMPTY_OR_DUPLICATED_CSV_HEADER');
  seen.add(key);
 }
 const data=rows.map((values,n)=>{
  if(values.length!==actual.length)throw Error('CSV_COLUMN_COUNT_MISMATCH_ON_ROW_'+(n+2));
  return {rowNo:n+1,values};
 });
 return {headers:actual,rows:data};
}
export function proposeMunicipalMapping(sourceHeaders){
 const keys=sourceHeaders.map(headerKey);
 return Object.fromEntries(MUNICIPAL_IMPORT_FIELDS.map(([field])=>{
  const candidates=(headers[field]||[field]).map(headerKey);
  return [field,sourceHeaders[candidates.map(s=>keys.indexOf(s)).find(i=>i>=0)??-1]||''];
 }));
}
const text=(v,max)=>typeof v==='string'?v.trim().slice(0,max+1):'';
const numeric=v=>{
 if(v===null||v===undefined||v==='')return null;
 if(typeof v==='number'&&Number.isFinite(v))return v;
 if(typeof v==='string'&&/^\d+(?:\.\d+)?$/.test(v.trim()))return Number(v);
 return NaN;
};
export function normaliseMunicipalRow(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return {issues:['INVALID_IMPORT_ROW'],row:null};
 const m=raw.domainMetadata;
 if(!m||typeof m!=='object'||Array.isArray(m))return {issues:['INVALID_ROAD_METADATA'],row:null};
 const issues=[];
 if(Object.keys(raw).some(k=>!['assetTag','name','captureProfile','domainMetadata'].includes(k))||
    Object.keys(m).some(k=>!['municipality','roadSurface','widthM','startKm','endKm','ward','village',
     'structureType','sourceReportedRCAM','sourceReportedCondition','legacyRegisterId'].includes(k)))
   issues.push('UNSUPPORTED_ASSET_FIELDS');
 const assetTag=text(raw.assetTag,90).toUpperCase(),name=text(raw.name,180);
 if(!/^[A-Z0-9_.-]{1,90}$/.test(assetTag))issues.push('INVALID_OR_MISSING_ROAD_ID');
 if(name.length<3||name.length>180)issues.push('ROAD_OR_STRUCTURE_NAME_REQUIRED');
 const profile=String(raw.captureProfile||'').trim();
 if(!['road-linear','civil-structure'].includes(profile))issues.push('ROADS_AND_STRUCTURES_ONLY');
 const municipality=text(m.municipality,150);
 if(municipality.length<2||municipality.length>150)issues.push('LOCAL_MUNICIPALITY_REQUIRED');
 const width=numeric(m.widthM),start=numeric(m.startKm),end=numeric(m.endKm);
 if(profile==='road-linear'&&(!Number.isFinite(width)||width<=0||width>100))
   issues.push('MEASURED_ROAD_WIDTH_REQUIRED');
 if((start===null)!==(end===null))issues.push('BOTH_CHAINAGE_BOUNDS_REQUIRED');
 if(start!==null&&end!==null&&(!Number.isFinite(start)||!Number.isFinite(end)||
    start<0||end<=start||end>1000))issues.push('INVALID_ROAD_CHAINAGE');
 if(width!==null&&(!Number.isFinite(width)||width<=0||width>100))issues.push('INVALID_ROAD_WIDTH');
 const surface=String(m.roadSurface||'').trim();
 if(surface&&!['Paved','Gravel'].includes(surface))issues.push('INVALID_SURFACE_TYPE');
 const type=text(m.structureType,80);
 const permitted=['Bridge','Major Culvert','Minor Culvert','Retaining Wall','Gantry','Tunnel',
  'Low-Level Bridge','Low-Level River Crossing','Light Mast'];
 if(profile==='civil-structure'&&!permitted.includes(type))issues.push('TMH19_STRUCTURE_TYPE_REQUIRED');
 const ward=text(m.ward,100),village=text(m.village,100);
 if(ward.length>100||village.length>100)issues.push('INVALID_ROAD_LOCATION');
 const extra=Object.fromEntries(['sourceReportedRCAM','sourceReportedCondition','legacyRegisterId']
  .map(k=>[k,text(m[k],120)]).filter(([,v])=>Boolean(v)));
 if(Object.values(extra).some(x=>x.length>120))issues.push('SOURCE_METADATA_TOO_LONG');
 if(issues.length)return {issues,row:null};
 return {issues:[],row:{assetTag,name,captureProfile:profile,
  domainMetadata:{municipality,...(surface?{roadSurface:surface}:{}),
   ...(width!==null?{widthM:width}:{}),...(start!==null?{startKm:start,endKm:end}:{}),
   ...(ward?{ward}:{}),...(village?{village}:{}),
   ...(profile==='civil-structure'?{structureType:type}:{}),
   ...extra,proclaimed:'Unverified'}}};
}
export function mapMunicipalRows(parsed,mapping,{defaultProfile='road-linear'}={}){
 const issues=[],out=[],seen=new Set();
 const lookup=Object.fromEntries(MUNICIPAL_IMPORT_FIELDS.map(([field])=>{
  const header=String(mapping?.[field]||'');
  return [field,header?parsed.headers.indexOf(header):-1];
 }));
 if(lookup.assetTag<0||lookup.name<0||lookup.municipality<0)
  throw Error('MAP_ROAD_ID_NAME_AND_MUNICIPALITY');
 if(Object.values(lookup).filter(n=>n>=0).length!==new Set(Object.values(lookup).filter(n=>n>=0)).size)
  throw Error('A_SOURCE_COLUMN_CANNOT_BE_MAPPED_TWICE');
 for(const r of parsed.rows){
  const value=k=>lookup[k]>=0?String(r.values[lookup[k]]||'').trim():'';
  const type=value('captureProfile');
  const profile=!type?defaultProfile:
   /^(road|road.linear|road segment|street|road network|paved road|gravel road)$/i.test(type)?'road-linear':
   /^(civil.structure|structure|bridge|culvert|road structure)$/i.test(type)?'civil-structure':type;
  const raw={assetTag:value('assetTag'),name:value('name'),captureProfile:profile,domainMetadata:{
   municipality:value('municipality'),roadSurface:value('roadSurface'),
   widthM:value('widthM'),startKm:value('startKm'),endKm:value('endKm'),
   ward:value('ward'),village:value('village'),structureType:value('structureType'),
   sourceReportedRCAM:value('sourceReportedRCAM'),
   sourceReportedCondition:value('sourceReportedCondition'),legacyRegisterId:value('legacyRegisterId')
  }};
  const result=normaliseMunicipalRow(raw),key=result.row?.assetTag;
  if(key&&seen.has(key))result.issues.push('DUPLICATE_ID_IN_FILE');
  if(key)seen.add(key);
  if(result.issues.length){issues.push({rowNo:r.rowNo+1,assetTag:raw.assetTag,issues:result.issues});continue}
  out.push({rowNo:r.rowNo,row:result.row});
 }
 return {total:parsed.rows.length,valid:out,errors:issues};
}
