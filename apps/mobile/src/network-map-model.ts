import type {Bounds,SpatialPage} from './spatial-api.ts';
import type {RecordData} from './workspace-api.ts';
import {parseRoadGeometry,type Coordinate} from './map-geometry.ts';
import {matchesNetworkSurfaceFilter,networkRoadStyle} from './vendor/network-assessment-style.mjs';
export const NATIONAL_BOUNDS:Bounds={west:16,east:34,south:-36,north:-21};
export const MAX_MAP_FEATURES=600;
const mercator=(latitude:number)=>Math.log(Math.tan(Math.PI/4+latitude*Math.PI/360));
const inverse=(y:number)=>(2*Math.atan(Math.exp(y))-Math.PI/2)*180/Math.PI;
export function moveMapBounds(bounds:Bounds,dx:number,dy:number,factor=1):Bounds{
 if(![dx,dy,factor].every(Number.isFinite)||factor<=0)throw Error('Invalid map movement');
 const spanX=Math.min(358,Math.max(0.0001,(bounds.east-bounds.west)*factor));
 const spanY=Math.min(168,Math.max(0.0001,(bounds.north-bounds.south)*factor));
 const x=Math.min(180-spanX/2,Math.max(-180+spanX/2,(bounds.east+bounds.west)/2+dx*(bounds.east-bounds.west)));
 const y=Math.min(84-spanY/2,Math.max(-84+spanY/2,(bounds.north+bounds.south)/2+dy*(bounds.north-bounds.south)));
 return {west:x-spanX/2,east:x+spanX/2,south:y-spanY/2,north:y+spanY/2};
}
export function mapZoom(bounds:Bounds){return Math.min(22,Math.max(0,Math.round(Math.log2(360/(bounds.east-bounds.west)))));}
export function sameMapBounds(a:Bounds,b:Bounds){return (Object.keys(a) as (keyof Bounds)[]).every(key=>Math.abs(a[key]-b[key])<0.000001);}
export function mapProjection(bounds:Bounds,width:number,height:number){
 const left=bounds.west*Math.PI/180,right=bounds.east*Math.PI/180,bottom=mercator(bounds.south),top=mercator(bounds.north);
 const scale=Math.min(width/(right-left),height/(top-bottom));
 const centreX=(left+right)/2,centreY=(top+bottom)/2;
 return {point:(point:Coordinate)=>({x:width/2+(point.longitude*Math.PI/180-centreX)*scale,y:height/2-(mercator(point.latitude)-centreY)*scale}),
  coordinate:(x:number,y:number):Coordinate=>({longitude:(centreX+(x-width/2)/scale)*180/Math.PI,latitude:inverse(centreY-(y-height/2)/scale)})};
}
export function appendMapPage(previous:SpatialPage|undefined,next:SpatialPage){
 if(next.mode!=='features'||previous?.mode!=='features')return next;
 const unique=new Map(previous.features.map(feature=>[feature.id,feature]));
 for(const feature of next.features)unique.set(feature.id,feature);
 return {...next,features:[...unique.values()].slice(0,MAX_MAP_FEATURES)};
}
export function drawableRoads(features:RecordData[],surface='all',subtype='all',progress='all',maxVertices=100000){
 let vertices=0,omitted=0;const lines:{feature:RecordData;coordinates:Coordinate[];key:string;style:ReturnType<typeof networkRoadStyle>}[]=[];
 for(const feature of features){
  const style=networkRoadStyle(feature);
  if(!matchesNetworkSurfaceFilter(feature,surface,subtype)||progress!=='all'&&style.progress!==progress)continue;
  const meta=feature.domain_metadata as RecordData|undefined;
  const parsed=parseRoadGeometry(meta?.geometry);
  if(parsed.invalid)omitted++;
  for(const [index,coordinates] of parsed.lines.entries()){
   if(vertices+coordinates.length>maxVertices){omitted++;continue;}
   vertices+=coordinates.length;lines.push({feature,coordinates,key:feature.id+':'+index,style});
  }
 }
 return {lines,omitted,vertices};
}
