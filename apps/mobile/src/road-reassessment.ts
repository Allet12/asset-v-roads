import type {Field} from './assessment-fields';
import type {PositionObservation} from './workflows';
import {validateFieldCapture} from './field-capture.ts';
export const roadStatusOptions=[['1','Built'],['2','To be Verified'],['3','Under Construction'],['4','New Link'],['5','Upgrade to Paved'],['6','Road Closed'],['7','Inaccessible'],['8','Track'],['9','Non-existent/delete'],['10','Private'],['clear','Remove response']] as const;
export const pavingTypes:Record<string,readonly string[]>={'Flexible Pavement':['FLEX'],'Block pavement':['BLOC'],'Concrete pavement':['CJP','DJP','CRC','UTCP']};
const text=(key:string,label:string,max=100):Field=>({key,label,max});
const numeric=(key:string,label:string):Field=>({key,label,numeric:true});
const choices=(key:string,label:string,options:string[],optionLabels?:Record<string,string>):Field=>({key,label,options,optionLabels});
export const reassessmentFields={
 ROAD_STATUS_REASSESSMENT:[choices('segmentStatus','Road segment status · Required',roadStatusOptions.map(([code])=>code),Object.fromEntries(roadStatusOptions)),text('assessor','Assessor · Required'),text('observedAt','Date observed · Required',10),choices('direction','Road direction · Required',['N','S','E','W'],{N:'North',S:'South',E:'East',W:'West'}),numeric('startKm','Observed section start (km)'),numeric('endKm','Observed section end (km)')],
 ROAD_SURFACE_REASSESSMENT:[text('assessor','Assessor · Required'),text('observedAt','Re-assessment date · Required',10),choices('changeExtent','Paved extent · Required',['Full','Partial'],{Full:'Entire registered road',Partial:'Only a section of the road'}),numeric('startKm','Paved section starts at (km)'),numeric('endKm','Paved section ends at (km)'),choices('surfaceSubtype','New paved surface · Required',Object.keys(pavingTypes),{'Flexible Pavement':'Flexible / bituminous','Block pavement':'Block paving','Concrete pavement':'Concrete pavement'}),choices('tmh18SurfaceType','TMH 18 surface type · Required',Object.values(pavingTypes).flat(),{FLEX:'FLEX · Bituminous / flexible',BLOC:'BLOC · Block paving',CJP:'CJP · Jointed plain',DJP:'DJP · Dowelled',CRC:'CRC · Continuously reinforced',UTCP:'UTCP · Ultra-thin reinforced'}),choices('roadType','TMH 18 road configuration',['S2U','S2P','N2U','N2P','D2P','D3P']),numeric('lanes','Number of lanes'),numeric('shoulders','Number of shoulders'),choices('direction','Primary direction',['N','S','E','W'],{N:'North',S:'South',E:'East',W:'West'}),choices('terrain','Terrain classification',['F','R','M'],{F:'Flat',R:'Rolling',M:'Mountainous'}),text('baseDate','Base construction / rehabilitation date (if known)',10),text('surfaceDate','Date of paving / last surfacing (if known)',10)]
};
export type ReassessmentKind=keyof typeof reassessmentFields;
export const isRoadReassessment=(kind:string):kind is ReassessmentKind=>Object.hasOwn(reassessmentFields,kind);
// Exact source lookup order: registered chainage first, then recorded length.
// Mapped distances are never used as registered chainage for reclassification.
export function reassessmentRange(meta:Record<string,unknown>){const numberFor=(...keys:string[])=>{for(const key of keys){const value=meta[key];if(value===null||value===undefined||value==='')continue;const n=Number(value);if(Number.isFinite(n)&&n>=0&&n<=1000)return n;}return null;};const start=numberFor('startKm','start_km'),end=numberFor('endKm','end_km'),length=numberFor('lengthKm','length_km','segmentLengthKm','segment_length_km');return start!==null&&end!==null&&end>start?{startKm:start,endKm:end}:length!==null&&length>0?{startKm:0,endKm:length}:null;}
export function buildReassessment(kind:ReassessmentKind,values:Record<string,string>,profile:string,meta:Record<string,unknown>,position?:PositionObservation){
 if(profile!=='road-linear')throw Error('Choose a registered road before recording its segment status.');
 const n=(key:string)=>values[key]?.trim()?Number(values[key]):null,range=reassessmentRange(meta),start=n('startKm'),end=n('endKm');
 const gps=position?{latitude:position.latitude,longitude:position.longitude,accuracyM:position.accuracyM,recordedAt:position.capturedAt}:null;
 const common={assessor:values.assessor||'',observedAt:values.observedAt||'',direction:values.direction||'',startKm:start,endKm:end,notes:values.notes||'',gps};
 let payload:Record<string,unknown>;
 if(kind==='ROAD_STATUS_REASSESSMENT'){
  if(values.segmentStatus==='5')throw Error('Continue to the full Upgrade to Paved sheet, including chainage, surface type and photographic evidence.');
  if(range&&start!==null&&end!==null&&(start<range.startKm-.000001||end>range.endKm+.000001))throw Error('The observed section must be within the registered road.');
  payload={...common,segmentStatus:values.segmentStatus||''};
 }else{
  if(meta.roadSurface!=='Gravel')throw Error('This workflow is for registered unpaved roads. Use TMH 9 to assess an existing paved road.');
  if(!range)throw Error('Registered road chainage or length is required. Locate the correct existing road before recording an upgrade.');
  if(start===null||end===null||!Number.isFinite(start)||!Number.isFinite(end)||start<range.startKm-.000001||end>range.endKm+.000001||end<=start)throw Error('Enter a valid paved section inside the registered chainage.');
  const whole=Math.abs(start-range.startKm)<=.000001&&Math.abs(end-range.endKm)<=.000001;if((values.changeExtent==='Full')!==whole)throw Error('Choose Full only for the entire registered range; Partial must cover less.');
  payload={...common,previousSurface:'Gravel',previousSubtype:meta.roadSurfaceSubtype||null,newSurface:'Paved',surfaceSubtype:values.surfaceSubtype||'',tmh18SurfaceType:values.tmh18SurfaceType||'',tmh18SegmentStatus:'5',changeExtent:values.changeExtent||'',surfaceDate:values.surfaceDate||null,baseDate:values.baseDate||null,lanes:n('lanes'),shoulders:n('shoulders'),roadType:values.roadType||'',terrain:values.terrain||''};
 }
 const issue=validateFieldCapture(kind,payload,profile);if(issue)throw Error(issue.replaceAll('_',' ').toLowerCase());return payload;
}
