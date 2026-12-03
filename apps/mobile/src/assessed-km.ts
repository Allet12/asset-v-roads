import {ApiError} from './api-error.ts';
export type AssessedRow={roadId:string;assessorId:string;assessor:string;day:string;surface:string;km:number|null;municipality:string;locality:string;rcam:string;road:string};
export type AssessedReport={rows:AssessedRow[]};
const text=(v:unknown,fallback='')=>typeof v==='string'?v.trim().slice(0,200):fallback;
const surfaceLabels:Record<string,string>={'gravel road':'Gravel','earth road':'Earth','flex pave':'Flexible pavement','flexible pavement':'Flexible pavement','block paved':'Block pavement','block pavement':'Block pavement',concrete:'Concrete pavement','concrete pavement':'Concrete pavement'};
const object=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=='object'||Array.isArray(v))throw new ApiError('INVALID_RESPONSE');return v as Record<string,unknown>;};
export function parseAssessedReport(value:unknown):AssessedReport{
 const data=object(value),roads=object(data.roads),assessors=object(data.assessors);
 if(!Array.isArray(data.records)||data.records.length>100000)throw new ApiError('INVALID_RESPONSE');
 const formatter=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Johannesburg',year:'numeric',month:'2-digit',day:'2-digit'});
 const rows=data.records.map((record:unknown)=>{
  if(!Array.isArray(record)||record.length!==4||typeof record[0]!=='string'||record.slice(1).some(v=>v!==null&&typeof v!=='string'))throw new ApiError('INVALID_RESPONSE');
  const road=Object.hasOwn(roads,record[0])?object(roads[record[0]]):{};
  if(road.km!=null&&(typeof road.km!=='number'||!Number.isFinite(road.km)||road.km<0||road.km>10000))throw new ApiError('INVALID_RESPONSE');
  const date=record[2]?new Date(record[2]):null;
  if(date&&!Number.isFinite(date.getTime()))throw new ApiError('INVALID_RESPONSE');
  const assessorId=text(record[1]),surface=text(record[3])||text(road.surface)||'Unclassified';
  return {roadId:record[0],assessorId,assessor:text(Object.hasOwn(assessors,assessorId)?assessors[assessorId]:null)|| (assessorId?'Assessor '+assessorId.slice(0,8):'Unassigned'),
   day:date?formatter.format(date):'',surface:surfaceLabels[surface.toLowerCase()]||surface,km:road.km==null?null:road.km as number,
   municipality:text(road.municipality)||'Unspecified municipality',locality:text(road.locality)||'Unspecified village/town',rcam:text(road.rcam)||'Unclassified',
   road:text(road.tag)||text(road.name)||record[0]};
 });
 return {rows:rows.sort((a,b)=>b.day.localeCompare(a.day))};
}
export type AssessedFilters={municipality:string;locality:string;surface:string;assessorId:string;from:string;to:string};
export const emptyAssessedFilters:AssessedFilters={municipality:'',locality:'',surface:'',assessorId:'',from:'',to:''};
export function filterAssessedRows(rows:AssessedRow[],f:AssessedFilters){return rows.filter(r=>(!f.municipality||r.municipality===f.municipality)&&(!f.locality||r.locality===f.locality)&&(!f.surface||r.surface===f.surface)&&(!f.assessorId||(f.assessorId==='__unassigned'?!r.assessorId:r.assessorId===f.assessorId))&&(!f.from||!!r.day&&r.day>=f.from)&&(!f.to||!!r.day&&r.day<=f.to));}
export function assessedDistance(rows:AssessedRow[]){
 const roads=new Map<string,number>();let missing=0;
 for(const row of rows){if(row.km===null){missing++;continue;}roads.set(row.roadId,row.km);}
 return {km:[...roads.values()].reduce((sum,v)=>sum+v,0),roads:roads.size,assessments:rows.length,missing};
}
export function assessedGroups(rows:AssessedRow[],key:(row:AssessedRow)=>string){
 const groups=new Map<string,AssessedRow[]>();for(const row of rows){const label=key(row);if(!groups.has(label))groups.set(label,[]);groups.get(label)!.push(row);}
 return [...groups].map(([label,items])=>({label,...assessedDistance(items)})).sort((a,b)=>b.km-a.km||a.label.localeCompare(b.label));
}
