/* Read-only, assessor-specific assessment trail geometry.
 * Black strokes are drawn ONLY for saved TMH 9 observations that can be
 * located on the registered road. A registered length without chainage uses
 * the same 0..length reference as the TMH 9 assessment form. Never infer
 * coverage from road status, historical condition or GPS movement.
 * Chainage is proportionally projected over the recorded road centreline;
 * it is a visual guide, not a surveyed chainage measurement.
 */
import {segments} from './unified-gis-core.mjs';

const radians=Math.PI/180;
const cleanNumber=value=>value!==null&&value!==undefined&&value!==''&&
 Number.isFinite(Number(value))?Number(value):null;
function lengthMetres(a,b){
 const x=(b.lat-a.lat)*radians,y=(b.lng-a.lng)*radians;
 const v=Math.sin(x/2)**2+Math.cos(a.lat*radians)*Math.cos(b.lat*radians)*Math.sin(y/2)**2;
 return 12742000*Math.asin(Math.min(1,Math.sqrt(Math.max(0,v))));
}
function sliceLine(points,start,end){
 const result=[];
 let at=0;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],distance=lengthMetres(a,b),next=at+distance;
  if(distance>0&&start<next&&end>at){
   const from=Math.max(0,(start-at)/distance),to=Math.min(1,(end-at)/distance);
   const interpolate=t=>({lat:a.lat+(b.lat-a.lat)*t,lng:a.lng+(b.lng-a.lng)*t});
   if(!result.length)result.push(interpolate(from));
   result.push(interpolate(to));
  }
  at=next;
  if(at>=end)break;
 }
 return result.length>=2?result:[];
}
export function assessorTrailPaths(road){
 if(road?.original?.myAssessed===true||road?.myAssessed===true)return segments(road);
 const meta=road?.meta||road?.domain_metadata||road?.domainMetadata||
  road?.original?.domain_metadata||road?.original?.domainMetadata||{};
 const captures=road?.original?.myAssessmentSegments??road?.myAssessmentSegments;
 if(!Array.isArray(captures)||!captures.length||captures.length>1000)return [];
 const registeredStart=cleanNumber(meta.startKm??meta.start_km);
 const registeredEnd=cleanNumber(meta.endKm??meta.end_km);
 const registeredLength=cleanNumber(meta.lengthKm??meta.length_km??
  meta.segmentLengthKm??meta.segment_length_km);
 // When the register has a measured length but no chainage, the TMH 9 form
 // records assessment bounds using 0..length. Reuse that exact reference.
 // Never guess a missing half of a chainage pair.
 const lengthOnly=registeredStart===null&&registeredEnd===null&&
  registeredLength!==null&&registeredLength>0&&registeredLength<=1000;
 const startKm=lengthOnly?0:registeredStart;
 const endKm=lengthOnly?registeredLength:registeredEnd;
 if(startKm===null||endKm===null||startKm<0||endKm<=startKm||endKm>1000)return [];
 const lines=segments(road);
 if(!lines.length)return [];
 const measured=lines.map(points=>({points,km:points.slice(1).reduce((sum,p,i)=>
  sum+lengthMetres(points[i],p),0)}));
 const total=measured.reduce((sum,line)=>sum+line.km,0);
 if(!Number.isFinite(total)||total<=0)return [];
 // Only intervals wholly within the registered road can contribute. Do not
 // clamp an invalid capture into a false progress mark.
 const intervals=captures.map(row=>[cleanNumber(row?.startKm),cleanNumber(row?.endKm)])
  .filter(([from,to])=>from!==null&&to!==null&&from>=startKm&&to<=endKm&&to>from)
  .sort((a,b)=>a[0]-b[0]);
 if(!intervals.length)return [];
 const merged=[];
 for(const [from,to] of intervals){
  const last=merged[merged.length-1];
  if(last&&from<=last[1]+0.000001)last[1]=Math.max(last[1],to);
  else merged.push([from,to]);
 }
 const paths=[];
 for(const [from,to] of merged){
  const a=(from-startKm)/(endKm-startKm)*total;
  const b=(to-startKm)/(endKm-startKm)*total;
  let position=0;
  for(const line of measured){
   const low=Math.max(0,a-position),high=Math.min(line.km,b-position);
   if(high>low&&line.km>0){
    const path=sliceLine(line.points,low,high);
    if(path.length>=2)paths.push(path);
   }
   position+=line.km;
   if(position>=b)break;
  }
 }
 return paths;
}

