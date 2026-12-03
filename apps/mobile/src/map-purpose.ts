import {drawableRoads} from './network-map-model.ts';
import {conditionColor,normalize} from './vendor/unified-gis-core.mjs';
import type {RecordData} from './workspace-api.ts';
import {assessorTrailPaths} from './vendor/assessor-trail.mjs';
export type MapPurpose='progress'|'condition';
export function purposeRoads(features:RecordData[],purpose:MapPurpose,surface='all',subtype='all',progress='all',trail=false){
 // Full GIS retains the website's road context and recorded condition layer.
 // Historical condition is separate from this year's saved-assessment progress.
 const result=drawableRoads(features,surface,subtype,purpose==='condition'?'all':progress);
 if(purpose==='condition')return {...result,lines:result.lines.map(line=>({...line,style:{...line.style,outer:'#ffffff',inner:conditionColor(normalize(line.feature))}}))};
 if(trail){const visible=new Set(result.lines.map(line=>line.feature.id));let budget=50000;for(const feature of features){if(!visible.has(feature.id))continue;for(const [index,path] of assessorTrailPaths(normalize(feature)).entries()){if(path.length>budget)continue;budget-=path.length;result.lines.push({feature,key:String(feature.id)+':trail:'+index,coordinates:path.map(p=>({latitude:p.lat,longitude:p.lng})),style:{...result.lines.find(line=>line.feature.id===feature.id)!.style,outer:'#ffffff',inner:'#111111'}});}}}
 return result;
}
