import { ApiError } from './api-error.ts';
import type { RecordData } from './workspace-api';
import {ROAD_SURFACE_SUBTYPES} from './vendor/assessment-surface-types.mjs';
export type RegisterValues=Record<string,string>;
const date=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function registerPayload(values:RegisterValues,profile:string,previous:RecordData={},creating=false){
 if(!['road-linear','civil-structure'].includes(profile)||!values.name?.trim()||values.name.length>150)throw new Error('Enter an asset name of at most 150 characters.');
 const optional=(key:string)=>values[key]?.trim()?Number(values[key]):null;
 const meta:RecordData={...previous};
 for(const key of ['municipality','ward','village','classification','functionalClass','proclaimed','roadSurface','roadSurfaceSubtype','structureType'])if(values[key]!==undefined){if(values[key])meta[key]=values[key].trim();else delete meta[key];}
 for(const key of ['startKm','endKm','widthM'])if(values[key]!==undefined){const value=optional(key);if(value!==null&&!Number.isFinite(value))throw new Error('Enter valid numeric chainage and width values.');meta[key]=value;}
 if((meta.startKm==null)!==(meta.endKm==null)||meta.startKm!=null&&(!(Number(meta.startKm)>=0)||!(Number(meta.endKm)>Number(meta.startKm))||Number(meta.endKm)>1000))throw new Error('Provide start/end chainage together, with end greater than start and at most 1000 km.');
 if(meta.widthM!=null&&(!(Number(meta.widthM)>0)||Number(meta.widthM)>100))throw new Error('Measured width must be greater than 0 and at most 100 metres.');
 if(creating&&profile==='road-linear'&&(!String(meta.municipality||'').trim()||meta.widthM==null))throw new Error('A new road needs its municipality and measured width.');
 if(meta.roadSurface!=null&&!['Paved','Gravel'].includes(String(meta.roadSurface)))throw new Error('Choose Paved or Unpaved for the observed surface.');
 if(meta.roadSurfaceSubtype!=null){const legacy=meta.roadSurface==='Paved'?['Block Paved','Flex Pave','Concrete']:['Earth','Ashfield','Reflect','Lock'];const allowed=[...(ROAD_SURFACE_SUBTYPES[String(meta.roadSurface)]||[]),...legacy];if(!allowed.includes(String(meta.roadSurfaceSubtype)))throw new Error('Choose a subcategory for the selected surface.');}
 if(values.geometry!==undefined){if(values.geometry.trim()){let geometry;try{geometry=JSON.parse(values.geometry);}catch{throw new Error('Recorded centreline must be valid GeoJSON.');}if(geometry.type!=='LineString'||!Array.isArray(geometry.coordinates)||geometry.coordinates.length<2||geometry.coordinates.length>5000||geometry.coordinates.some((p:unknown)=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||Math.abs(p[0])>180||Math.abs(p[1])>90))throw new Error('Use a recorded LineString with 2–5000 WGS84 longitude/latitude pairs.');meta.geometry=geometry;}else if(previous.geometry==null)delete meta.geometry;}
 const payload:RecordData={name:values.name.trim(),captureProfile:profile,assetNature:'Immovable',domainMetadata:meta};
 if(creating){if(!/^[A-Za-z0-9_.+()-]{1,90}$/.test(values.assetTag||''))throw new Error('Enter a valid unique asset tag (up to 90 characters).');payload.assetTag=values.assetTag;}
 for(const key of ['serialNumber','custodian','condition'])if(values[key]!==undefined)payload[key]=values[key].trim()||null;
 return payload;
}
export function registerIsLocked(meta:RecordData){return String(meta.registerSource||'').trim().toUpperCase()==='RRAMS';}

export function applyRegisterFilters(params:URLSearchParams,filters:{profile?:string;municipality?:string;ward?:string;surface?:string;subtype?:string;verification?:string}){
 for(const key of ['municipality','ward'] as const){const value=filters[key]?.trim();if(value){if(!/^[\w .\/-]{1,80}$/.test(value))throw new ApiError('INVALID_ROAD_SEARCH',400);params.set(key,value);}}
 if(filters.profile){if(!['road-linear','civil-structure'].includes(filters.profile))throw new ApiError('INVALID_ROAD_SEARCH',400);params.set('profile',filters.profile);}
 if(filters.verification){if(!['verified','pending'].includes(filters.verification))throw new ApiError('INVALID_ROAD_SEARCH',400);params.set('verification',filters.verification);}
 if(filters.subtype){const types=[...Object.values(ROAD_SURFACE_SUBTYPES).flat(),'Earth','Ashfield','Reflect','Lock','Block Paved','Flex Pave','Concrete'];if(!types.includes(filters.subtype))throw new ApiError('INVALID_ROAD_SEARCH',400);params.set('subtype',filters.subtype);}
 if(filters.surface){if(!['Paved','Gravel'].includes(filters.surface))throw new ApiError('INVALID_ROAD_SEARCH',400);params.set('surface',filters.surface);}
}
