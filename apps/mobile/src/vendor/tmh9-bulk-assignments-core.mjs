/* TMH 9 bulk assignment transport: a bounded set of individually authorised,
 * audited existing POST requests. A partial failure never silently repeats a
 * successful assignment, nor bypasses server-side road/role/municipality checks.
 */
export const BULK_ASSIGN_LIMIT=100;
export function validRoadId(value){
 return typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
export function chooseVisibleRoads(selected,ids,cap=BULK_ASSIGN_LIMIT){
 const next=new Set(selected);
 let ignored=0;
 for(const id of ids){
  if(!validRoadId(id))continue;
  if(!next.has(id)&&next.size>=cap){ignored++;continue}
  next.add(id);
 }
 return {selected:next,ignored};
}
export async function assignRoadsInBulk({roadIds,assigneeId,dueAt=null,notes='',post,onProgress=()=>{},isActive=()=>true,concurrency=3}){
 if(!Array.isArray(roadIds)||!roadIds.length||roadIds.length>BULK_ASSIGN_LIMIT||
  new Set(roadIds).size!==roadIds.length||roadIds.some(id=>!validRoadId(id))||
  !validRoadId(assigneeId)||typeof post!=='function')
  throw Error('INVALID_BULK_ASSIGNMENT_TARGET');
 const result={assigned:[],skipped:[],failed:[],remaining:[],total:roadIds.length};
 let index=0,stop=false;
 const worker=async()=>{
  while(!stop&&index<roadIds.length){
   if(!isActive()){stop=true;break}
   const id=roadIds[index++];
   try{
    const payload={assetId:id,assigneeId,dueAt,notes};
    const response=await post('/api/road-field-assignments',payload);
    if(!isActive()){stop=true;result.failed.push({id,error:'WORKSPACE_CHANGED'});break}
    if(!response?.assignment?.id)throw Error('ASSIGNMENT_NOT_CONFIRMED');
    result.assigned.push(id);
   }catch(error){
    const message=String(error?.data?.error||error?.message||'REQUEST_FAILED');
    if(message==='ROAD_ALREADY_ASSIGNED')result.skipped.push(id);
    else result.failed.push({id,error:message.slice(0,120)});
    if(/(?:^|\b)(UNAUTHENTICATED|FORBIDDEN|SESSION_EXPIRED|WORKSPACE_CHANGED|401|403)(?:\b|$)/i.test(message))
      stop=true;
   }
   onProgress({done:result.assigned.length+result.skipped.length+result.failed.length,total:roadIds.length,
    assigned:result.assigned.length,skipped:result.skipped.length,failed:result.failed.length});
  }
 };
 await Promise.all(Array.from({length:Math.min(Math.max(1,Number(concurrency)||3),3,roadIds.length)},worker));
 result.remaining=roadIds.slice(index);
 return result;
}
