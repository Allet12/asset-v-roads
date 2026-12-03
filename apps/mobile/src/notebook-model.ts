import type { CaptureKind } from './assessment-fields';
import type { RecordData } from './workspace-api';
export type QueuedAssessment={id:string;generation:number;data:{kind:'assessment';batchId?:string;assetId:string;assetTag:string;captureProfile:string;captureType:CaptureKind;state:'Draft'|'Queued'|'Uncertain'|'Conflict'|'Received'|'Discarded';form:RecordData;submission?:{assetId:string;captureProfile:string;captureType:CaptureKind;payload:RecordData;evidenceIds:string[];idempotencyKey:string};receipt?:string;message?:string;updatedAt:string}};
export function notebookRecord(value:{id:string;generation:number;data:RecordData}):QueuedAssessment{
 const d=value.data;const uuid=/^[0-9a-f-]{36}$/i;
 if(d.kind!=='assessment'||!uuid.test(value.id)||!uuid.test(String(d.assetId))||!['TMH9_VISUAL_DRAFT','TRAFFIC_COUNT','ROAD_SIGN','TMH19_STRUCTURE_INSPECTION','ROAD_STATUS_REASSESSMENT','ROAD_SURFACE_REASSESSMENT'].includes(String(d.captureType))||!['Draft','Queued','Uncertain','Conflict','Received','Discarded'].includes(String(d.state))||!d.form||typeof d.form!=='object')throw new Error('The encrypted notebook record is invalid. It was preserved.');
 if(!Number.isSafeInteger(value.generation)||value.generation<1||typeof d.assetTag!=='string'||!Number.isFinite(Date.parse(String(d.updatedAt)))||!['road-linear','civil-structure'].includes(String(d.captureProfile)))throw new Error('Notebook metadata is invalid.');
 const form=d.form as RecordData;const asset=form.asset as RecordData;
 if(!asset||asset.id!==d.assetId||asset.capture_profile!==d.captureProfile||typeof asset.asset_tag!=='string'||typeof asset.name!=='string')throw new Error('Notebook asset binding is invalid.');
 if(!form.values||typeof form.values!=='object'||Array.isArray(form.values)||Object.values(form.values).some(v=>typeof v!=='string')||!Array.isArray(form.evidence)||form.evidence.some(id=>typeof id!=='string'||!uuid.test(id)))throw new Error('Notebook form values are invalid.');
 if(form.surface!=='Paved'&&form.surface!=='Gravel'&&!(form.surface===''&&(d.state==='Draft'||d.captureType!=='TMH9_VISUAL_DRAFT')))throw new Error('Notebook catalogue surface is invalid.');
 if(!form.attributes||typeof form.attributes!=='object'||Array.isArray(form.attributes)||Object.values(form.attributes).some(v=>typeof v!=='string')||!form.observations||typeof form.observations!=='object'||Array.isArray(form.observations))throw new Error('Notebook observations are invalid.');
 const r=value as QueuedAssessment;
 if(['Queued','Uncertain','Received','Conflict'].includes(r.data.state)&&(!r.data.submission||r.data.submission.assetId!==r.data.assetId||r.data.submission.captureType!==r.data.captureType||r.data.submission.idempotencyKey!==r.id))throw new Error('Queued submission binding is invalid. It was preserved.');
 if(r.data.submission&&(!r.data.submission.payload||typeof r.data.submission.payload!=='object'||!Array.isArray(r.data.submission.evidenceIds)||r.data.submission.evidenceIds.some(id=>!uuid.test(id))||r.data.submission.captureProfile!==r.data.captureProfile))throw new Error('Notebook submission is invalid.');
 if(r.data.state==='Received'&&!uuid.test(String(r.data.receipt)))throw new Error('Notebook receipt is invalid.');
 return r;
}
export function queueOutcome(error:{status?:number;code?:string}){
 if(error.status===409||error.status===422||error.status===400)return 'Conflict' as const;
 return 'Uncertain' as const;
}
