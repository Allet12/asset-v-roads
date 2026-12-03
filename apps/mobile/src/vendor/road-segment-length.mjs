/* Road length shown at map selection; never conflate observed GPS with a surveyed length.
 * Prefer the registered segment length, then recorded chainage. If no figure was
 * commissioned, compute a clearly labelled approximate centreline distance.
 */
const finite=value=>value!==null&&value!==undefined&&value!==''&&
  Number.isFinite(Number(value))?Number(value):null;
const distanceLimit=5000;
const lengthValue=value=>{
 const n=finite(value);return n!==null&&n>=0&&n<=distanceLimit?n:null;
};
const degrees=Math.PI/180;
function coordinateValid(point){
 return Array.isArray(point)&&point.length>=2&&
  Number.isFinite(Number(point[0]))&&Number.isFinite(Number(point[1]))&&
  Number(point[0])>=16&&Number(point[0])<=34&&
  Number(point[1])>=-36&&Number(point[1])<=-21;
}
function metresBetween(a,b){
 const lat1=Number(a[1])*degrees,lat2=Number(b[1])*degrees;
 const dLat=(Number(b[1])-Number(a[1]))*degrees;
 const dLon=(Number(b[0])-Number(a[0]))*degrees;
 const v=Math.sin(dLat/2)**2+Math.cos(lat1)*Math.cos(lat2)*Math.sin(dLon/2)**2;
 return 12742*Math.asin(Math.min(1,Math.sqrt(Math.max(0,v))));
}
export function roadSegmentLength(road){
 const meta=road?.meta||road?.domainMetadata||road?.domain_metadata||
   road?.raw?.domain_metadata||road?.original?.domain_metadata||
   road?.original?.domainMetadata||{};
 // A register number takes precedence over map geometry; 0 is valid when explicitly recorded.
 for(const value of [meta.lengthKm,meta.length_km,meta.segmentLengthKm,meta.segment_length_km]){
  const km=lengthValue(value);
  if(km!==null)return {km,source:'register',approximate:false};
 }
 const start=lengthValue(meta.startKm??meta.start_km);
 const end=lengthValue(meta.endKm??meta.end_km);
 if(start!==null&&end!==null&&end>start){
  return {km:end-start,source:'chainage',approximate:false};
 }
 const shape=meta.geometry;
 const lines=shape?.type==='LineString'?[shape.coordinates]:
  shape?.type==='MultiLineString'?shape.coordinates:[];
 if(!Array.isArray(lines)||!lines.length)return null;
 let length=0,links=0;
 for(const points of lines){
  if(!Array.isArray(points)||points.length<2||points.length>10000||
    !points.every(coordinateValid))return null;
  for(let i=1;i<points.length;i++){
   length+=metresBetween(points[i-1],points[i]);links++;
  }
 }
 return links>0&&Number.isFinite(length)&&length<=distanceLimit?
  {km:length,source:'mapped-geometry',approximate:true}:null;
}
export function roadSegmentLengthLabel(road){
 const result=roadSegmentLength(road);
 if(!result)return 'Length not recorded';
 const formatted=result.km.toLocaleString('en-ZA',{minimumFractionDigits:2,maximumFractionDigits:2});
 return formatted+' km'+(result.approximate?' · approx. from map':'');
}
