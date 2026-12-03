import {descriptor} from './vendor/assessment-draft.mjs';
import {ROAD_SURFACE_SUBTYPES,assessmentCataloguePolicy,EARTH_NOT_APPLICABLE_RATINGS,EARTH_NOT_APPLICABLE_ATTRIBUTES} from './vendor/assessment-surface-types.mjs';
import {currentRoadContext} from './vendor/tmh9-complete-record.mjs';
import {savedSpecialDetails,savedSpecialResponses} from './special-surface.ts';
import {reassessmentRange} from './road-reassessment.ts';
type Data=Record<string,unknown>;
export type PreviousInspection={assetId:string;capturedAt:string;payload:Data};
export function newestPrevious(items:PreviousInspection[]){return items.filter(item=>item.payload?.format==='RISKGRID_TMH9_VISUAL_DRAFT_V1'&&Number.isFinite(Date.parse(item.capturedAt))).sort((a,b)=>Date.parse(b.capturedAt)-Date.parse(a.capturedAt))[0];}
export function previousInspectionForm(asset:{id:string;name:string;domain_metadata?:Data},previous:PreviousInspection,today=new Date().toISOString().slice(0,10)){
 const meta=asset.domain_metadata||{},payload=previous.payload,range=reassessmentRange(meta),previousSubtype=String(payload.surfaceSubtype||''),registeredSubtype=String(meta.roadSurfaceSubtype||''),registeredSurface=String(meta.roadSurface||'');
 const previousSurface=(ROAD_SURFACE_SUBTYPES.Paved||[]).includes(previousSubtype)?'Paved':(ROAD_SURFACE_SUBTYPES.Gravel||[]).includes(previousSubtype)?'Gravel':'';
 const previousAllowed=!!previousSurface&&(!registeredSurface||registeredSurface===previousSurface);
 const subtype=previousAllowed?previousSubtype:(ROAD_SURFACE_SUBTYPES[registeredSurface]||[]).includes(registeredSubtype)?registeredSubtype:'';
 const surface=(ROAD_SURFACE_SUBTYPES.Paved||[]).includes(subtype)?'Paved':(ROAD_SURFACE_SUBTYPES.Gravel||[]).includes(subtype)?'Gravel':registeredSurface;
 const match=!!subtype&&subtype===previousSubtype,policy=assessmentCataloguePolicy(surface,subtype),catalogue=descriptor(surface);
 const observations:Record<string,Record<string,string>>={},attributes:Record<string,string>={};
 if(match&&policy!=='notes-only'){
  for(const row of Array.isArray(payload.ratings)?payload.ratings:[]){if(!row||typeof row!=='object')continue;const item=catalogue.items.find(item=>item.code===row.code);if(!item||policy==='earth'&&EARTH_NOT_APPLICABLE_RATINGS.includes(item.code))continue;if(item.kind==='rating'&&Number.isInteger(row.degree)&&row.degree>=0&&row.degree<=4)observations[item.code]={rating:String(row.degree+1)};else if(item.kind==='de'&&Number.isInteger(row.degree)&&row.degree>=0&&row.degree<=5&&(row.degree===0||Number.isInteger(row.extent)&&row.extent>=1&&row.extent<=5))observations[item.code]={degree:String(row.degree),extent:String(row.degree===0?0:row.extent)};}
  const source=payload.attributes&&typeof payload.attributes==='object'?payload.attributes as Data:{};for(const choice of catalogue.choices){const value=source[choice.column];if(choice.column==='GRADIENT'&&previous.assetId!==asset.id||policy==='earth'&&EARTH_NOT_APPLICABLE_ATTRIBUTES.includes(choice.column))continue;if(typeof value==='string'&&choice.options.some(option=>option.value===value))attributes[choice.column]=value;}
 }
 const context=currentRoadContext({name:asset.name,domainMetadata:meta}),prior=payload.roadContext&&typeof payload.roadContext==='object'?payload.roadContext as Data:{};
 for(const key of ['rcamClass','roadWidthM','speedLimitKmh','longitudinalSlopePercent','crossfallPercent','shoulderLeftWidthM','shoulderRightWidthM','laneCount','routeClass','trafficClass','terrainClass','dustinessDegree'])if(prior[key]!==null&&prior[key]!==undefined)context[key]=prior[key];
 return {values:{observedAt:today,startKm:range?String(range.startKm):'',endKm:range?String(range.endKm):'',surfaceSubtype:subtype,notes:typeof payload.notes==='string'?payload.notes:''},surface,observations,attributes,evidence:[],roadContextOriginal:context,roadContextValues:Object.fromEntries(Object.entries(context).map(([key,value])=>[key,value==null?'':String(value)])),roadContextEnabled:true,specialDetails:match?savedSpecialDetails(payload):{},specialResponses:match?savedSpecialResponses(payload):{}};
}
