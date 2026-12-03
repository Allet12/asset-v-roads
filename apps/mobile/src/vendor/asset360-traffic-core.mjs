/* Selection-scoped, read-only traffic observations for Asset360.
 * Never manufacture AADT, extrapolate counts or combine separate survey days.
 */
const fieldKeys=['cars','lightDelivery','motorcycles','minibusTaxis','buses','trucksShort',
 'trucksMedium','trucksLong','animalDrawn','nmt'];
const integer=v=>Number.isSafeInteger(v)&&v>=0&&v<=100000000;
function countedClasses(values,fields){
 if(!values||typeof values!=='object'||Array.isArray(values))return null;
 const rows=[];
 for(const [key,label] of fields){
  const amount=values[key];
  if(integer(amount))rows.push({key,label,amount});
 }
 return rows.length?rows:null;
}
const fieldNames={
 cars:'Cars',lightDelivery:'Light delivery',motorcycles:'Motorcycles',
 minibusTaxis:'Minibus taxis',buses:'Buses',trucksShort:'Short trucks',
 trucksMedium:'Medium trucks',trucksLong:'Long trucks',
 animalDrawn:'Animal-drawn',nmt:'Non-motorised'
};
const safeText=v=>v==null?'':String(v).slice(0,300);
export function asset360TrafficObservations(assetId,{cdmItem=null,captures=[]}={}){
 const id=String(assetId||'');
 if(!id)return [];
 const list=[];
 if(cdmItem&&String(cdmItem.id)===id){
  const cdm=cdmItem.domainMetadata?.cdmTrafficSourceObservations;
  if(Array.isArray(cdm))for(const item of cdm){
   if(!item||typeof item!=='object')continue;
   const total=integer(item.observedTotal)?item.observedTotal:null;
   const fields=countedClasses(item.observedCounts||{},
    Object.keys(item.observedCounts||{}).slice(0,30).map(k=>[k,safeText(k)]));
   list.push({
    type:'Historical CDM count',date:safeText(item.countDate),
    hours:item.durationHours!==null&&item.durationHours!==undefined&&item.durationHours!==''&&Number.isFinite(Number(item.durationHours))?Number(item.durationHours):null,
    direction:safeText(item.laneCode)||'Not recorded',method:'Manual source count',
    station:'',source:safeText(item.sourceReference||'CDM traffic CSV')+
      (item.sourceLine?' · line '+safeText(item.sourceLine):''),
    total,classes:fields||[],issues:Array.isArray(item.qualityIssues)?item.qualityIssues.map(safeText).slice(0,12):[]
   });
  }
 }
 if(Array.isArray(captures))for(const capture of captures){
  if(String(capture?.asset_id)!==id||capture.capture_type!=='TRAFFIC_COUNT'||
    capture.status==='Superseded')continue;
  const p=capture.payload||{};
  const full=fieldKeys.every(k=>integer(p.counts?.[k]));
  const classes=full?fieldKeys.map(k=>({key:k,label:fieldNames[k],amount:p.counts[k]})):[];
  const total=full?classes.reduce((sum,k)=>sum+k.amount,0):null;
  list.push({
   type:'Field traffic count',date:safeText(p.countDate),
   hours:p.durationHours!==null&&p.durationHours!==undefined&&p.durationHours!==''&&Number.isFinite(Number(p.durationHours))?Number(p.durationHours):null,
   direction:safeText(p.direction)||'Not recorded',method:safeText(p.method)||'Not recorded',
   station:safeText(p.station)||'',source:'Asset V field observation',
   status:safeText(capture.status),total:integer(total)?total:null,
   classes,issues:[]
  });
 }
 return list.sort((a,b)=>String(b.date).localeCompare(String(a.date)));
}
