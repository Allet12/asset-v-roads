import {ApiError} from './api-error.ts';
export const historyModes=['daily','weekly','monthly'] as const;
export type HistoryMode=typeof historyModes[number];
export type HistoryPeriod={period:string;km:number;roadCount:number;sectionCount:number};
export type AssessorHistory={todayKm:number;weekKm:number;monthKm:number;totalKm:number;timeZone:'Africa/Johannesburg';history:Record<HistoryMode,HistoryPeriod[]>};
const distance=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const count=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const object=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=='object'||Array.isArray(v))throw new ApiError('INVALID_RESPONSE');return v as Record<string,unknown>;};
export function parseAssessorHistory(value:unknown):AssessorHistory{
 const data=object(value);if(data.mode!=='my-assessment-summary'||data.timeZone!=='Africa/Johannesburg'||![data.todayKm,data.weekKm,data.monthKm,data.totalKm].every(distance))throw new ApiError('INVALID_RESPONSE');
 const source=object(data.history),history={} as AssessorHistory['history'];
 for(const mode of historyModes){const rows=source[mode];if(!Array.isArray(rows)||rows.length>10000)throw new ApiError('INVALID_RESPONSE');const seen=new Set<string>();history[mode]=rows.map(raw=>{const row=object(raw),period=row.period;if(typeof period!=='string'||!(mode==='monthly'?/^\d{4}-\d{2}$/:/^\d{4}-\d{2}-\d{2}$/).test(period))throw new ApiError('INVALID_RESPONSE');const date=period.length===7?period+'-01':period;if(!Number.isFinite(Date.parse(date+'T12:00:00Z'))||new Date(date+'T12:00:00Z').toISOString().slice(0,10)!==date||seen.has(period)||!distance(row.km)||!count(row.roadCount)||!count(row.sectionCount))throw new ApiError('INVALID_RESPONSE');seen.add(period);return {period,km:row.km,roadCount:row.roadCount as number,sectionCount:row.sectionCount as number};});}
 return {todayKm:data.todayKm as number,weekKm:data.weekKm as number,monthKm:data.monthKm as number,totalKm:data.totalKm as number,timeZone:'Africa/Johannesburg',history};
}
export function assessorHistoryCsv(rows:HistoryPeriod[]){return '\uFEFF'+['Period,Assessed km,Distinct roads,Saved assessments',...rows.map(row=>[row.period,row.km,row.roadCount,row.sectionCount].join(','))].join('\r\n');}
export function historyPeriodLabel(period:string){return new Intl.DateTimeFormat('en-ZA',{timeZone:'Africa/Johannesburg',month:'short',year:'numeric',...(period.length===10?{day:'numeric'}:{})}).format(new Date((period.length===7?period+'-01':period)+'T12:00:00Z'));}
