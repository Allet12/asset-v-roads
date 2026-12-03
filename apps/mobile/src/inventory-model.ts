import type {Road} from './api';
import {registerIsLocked} from './register-fields.ts';
import {can} from './workflows.ts';
import type {User} from './api';
import {formatCsv} from './vendor/network-register-export.mjs';
export const inventoryModes=[['all','All roads'],['segments','Road segments'],['structures','Road structures'],['unverified','Unverified'],['exceptions','Exceptions']] as const;
export type InventoryMode=typeof inventoryModes[number][0];
export const inventoryColumns=['Road section / structure','Class / directorate','Road authority','Location','Verification','Evidence confidence','Control risk','Recorded book value'] as const;
export function inventoryFilters(mode:InventoryMode,profile='',verification=''){return {profile:mode==='segments'?'road-linear':mode==='structures'?'civil-structure':profile,verification:mode==='unverified'?'pending':verification};}
export function inventoryEditAllowed(user:User|undefined,selected:Road[],preview:boolean){return !!user&&!preview&&can(user,'assets.write')&&selected.length===1&&!registerIsLocked(selected[0].domain_metadata);}
export function selectedInventoryCsv(rows:Road[]){if(!rows.length)throw Error('Select at least one road or structure to export.');if(new Set(rows.map(row=>row.id)).size!==rows.length)throw Error('One selected record is no longer on this page. Refresh and select again.');return formatCsv([['Road reference','Road / structure','Capture profile','Verification','Municipality','Location','Surface','Register source'],...rows.map(row=>[row.asset_tag,row.name,row.capture_profile,row.verification_status,row.domain_metadata.municipality,row.current_location_name,row.domain_metadata.roadSurface,row.domain_metadata.registerSource])],{spreadsheetSafe:true});}
export function inventoryCell(road:Road,label:typeof inventoryColumns[number]){
 const missing=(v:unknown,fallback='\u2014')=>v==null||v===''?fallback:String(v);
 switch(label){case 'Road section / structure':return road.name;case 'Class / directorate':return [missing(road.asset_class_name,'Unclassified'),missing(road.department_name,'')].filter(Boolean).join('\n');case 'Road authority':return missing(road.current_custodian_name,'Unassigned');case 'Location':return missing(road.current_location_name,'Area name not recorded');case 'Verification':return missing(road.verification_status,'Unverified');case 'Evidence confidence':return road.verification_confidence==null?'\u2014':road.verification_confidence+'%';case 'Control risk':return [missing(road.risk_score),missing(road.risk_band,'Not scored')].join(' ');case 'Recorded book value':return road.carrying_value==null?'\u2014':new Intl.NumberFormat('en-ZA',{style:'currency',currency:'ZAR',maximumFractionDigits:0}).format(road.carrying_value);}
}
