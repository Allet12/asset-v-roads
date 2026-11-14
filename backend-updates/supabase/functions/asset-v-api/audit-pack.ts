/** Bounded evidence manifests include only the selected, authorised assets' events. */
export async function auditPack(req:Request,path:string,entityId:string,user:any,c:{sb:any;body:(r:Request)=>Promise<any>;json:(value:any,status?:number)=>Response;fail:(code:string,status?:number)=>Response;sha:(value:string)=>Promise<string>;canonical:(value:any)=>any;audit:(entity:string,userId:string,type:string,data:any)=>Promise<any>}){
 if(path!=='/api/audit-pack'||req.method!=='POST')return null;
 const b=await c.body(req);const requested=b.assetIds;
 if(requested!==undefined&&(!Array.isArray(requested)||requested.length<1||requested.length>500||new Set(requested).size!==requested.length||requested.some(id=>typeof id!=='string'||!/^[0-9a-f-]{36}$/i.test(id))))return c.fail('INVALID_AUDIT_ASSET_SELECTION',422);
 let assetsQuery=c.sb.from('assets').select('*').eq('entity_id',entityId).order('asset_tag').limit(501);
 if(requested)assetsQuery=assetsQuery.in('id',requested);
 const assetsResult=await assetsQuery;
 if(assetsResult.error)return c.fail('AUDIT_PACK_UNAVAILABLE',503);
 const assets=assetsResult.data||[];
 if(assets.length>500)return c.fail('AUDIT_PACK_SELECT_SMALLER_RANGE',413);
 if(requested&&assets.length!==requested.length)return c.fail('ASSET_NOT_FOUND',404);
 const ids=assets.map(a=>a.id);
 const eventsResult=ids.length?await c.sb.from('audit_events').select('*').eq('entity_id',entityId).in('asset_id',ids).order('id').limit(5001):{data:[],error:null};
 if(eventsResult.error)return c.fail('AUDIT_PACK_UNAVAILABLE',503);
 if(eventsResult.data.length>5000)return c.fail('AUDIT_PACK_SELECT_SMALLER_RANGE',413);
 const manifest:any={generatedAt:new Date().toISOString(),generatedBy:user.email,entityId,assets,events:eventsResult.data,scope:{kind:'selected-assets',assetIds:ids,complete:true,globalEventsIncluded:false}};
 manifest.checksum=await c.sha(JSON.stringify(c.canonical({assets:manifest.assets,events:manifest.events})));
 await c.audit(entityId,user.id,'AUDIT_PACK_GENERATED',{assetCount:assets.length,checksum:manifest.checksum,scope:manifest.scope});
 return c.json(manifest);
}
