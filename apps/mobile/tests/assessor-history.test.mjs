import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseAssessorHistory,assessorHistoryCsv,historyPeriodLabel} from '../src/assessor-history.ts';
import {createSpatialApi} from '../src/spatial-api.ts';
const summary=()=>({mode:'my-assessment-summary',timeZone:'Africa/Johannesburg',todayKm:0,weekKm:2,monthKm:2,totalKm:1,roadCount:1,sectionCount:2,excludedCaptures:0,history:{daily:[{period:'2026-12-01',km:1,roadCount:1,sectionCount:1},{period:'2026-11-30',km:1,roadCount:1,sectionCount:1}],weekly:[{period:'2026-11-30',km:1,roadCount:1,sectionCount:2}],monthly:[{period:'2026-12',km:1,roadCount:1,sectionCount:1}]}});
test('personal history retains server period and lifetime semantics, including a recorded zero',()=>{
 const data=parseAssessorHistory(summary());assert.equal(data.todayKm,0);assert.equal(data.totalKm,1);assert.equal(data.history.daily.reduce((sum,row)=>sum+row.km,0),2);assert.equal(data.history.weekly[0].km,1);assert.match(historyPeriodLabel('2026-12'),/Dec.*2026/);
 assert.equal(assessorHistoryCsv(data.history.weekly),'\uFEFFPeriod,Assessed km,Distinct roads,Saved assessments\r\n2026-11-30,1,1,2');
});
test('partial, negative, wrong-timezone, duplicate and invalid-date history cannot become verified zero totals',()=>{
 const missing=summary();delete missing.todayKm;assert.throws(()=>parseAssessorHistory(missing));
 for(const change of [data=>data.timeZone='UTC',data=>data.monthKm=-1,data=>data.history.daily[0].period='2026-02-30',data=>data.history.weekly[0].sectionCount=1.5,data=>data.history.monthly.push({...data.history.monthly[0]})]){const data=summary();change(data);assert.throws(()=>parseAssessorHistory(data));}
});
test('the map summary and productivity history use one self-scoped endpoint; older summary-only responses remain usable',async()=>{
 let response=summary(),calls=0;const api=createSpatialApi({baseUrl:'https://test.supabase.co/functions/v1/asset-v-api',publicKey:'test-public'},async(url,options)=>{calls++;assert.equal(new URL(url).search,'?myAssessedKm=1');assert.equal(options.headers.Authorization,'Bearer user-session');return new Response(JSON.stringify(response));});
 const full=await api.myAssessedSummary('user-session');assert.equal(full.historyData.todayKm,0);assert.equal(full.totalKm,1);delete response.history;const older=await api.myAssessedSummary('user-session');assert.equal(older.historyData,null);assert.equal(older.totalKm,1);assert.equal(calls,2);
});
