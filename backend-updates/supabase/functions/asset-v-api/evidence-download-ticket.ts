/** JSON tickets let native clients download originals without forwarding session headers through redirects. */
export async function evidenceDownloadTicket(req:Request,path:string,entityId:string,c:{sb:any;bucket:string;json:(value:any,status?:number)=>Response;fail:(code:string,status?:number)=>Response}){
 const match=path.match(/^\/api\/evidence\/([0-9a-f-]{36})\/download-ticket$/i);if(!match||req.method!=='GET')return null;
 const {data:e,error}=await c.sb.from('evidence').select('id,asset_id,storage_key,sha256,size_bytes,content_type,original_filename,status').eq('id',match[1]).eq('entity_id',entityId).eq('status','Stored').maybeSingle();
 if(error)return c.fail('EVIDENCE_LOOKUP_FAILED',503);if(!e)return c.fail('NOT_FOUND',404);
 const {data:asset,error:assetError}=await c.sb.from('assets').select('id,capture_profile').eq('id',e.asset_id).eq('entity_id',entityId).maybeSingle();
 if(assetError)return c.fail('EVIDENCE_LOOKUP_FAILED',503);if(!asset||!['road-linear','civil-structure'].includes(asset.capture_profile))return c.fail('NOT_FOUND',404);
 if(!/^[a-f0-9]{64}$/.test(String(e.sha256))||!Number.isSafeInteger(Number(e.size_bytes))||Number(e.size_bytes)<1||Number(e.size_bytes)>50*1024*1024)return c.fail('EVIDENCE_METADATA_INVALID',409);
 const signed=await c.sb.storage.from(c.bucket).createSignedUrl(e.storage_key,60,{download:e.original_filename||true});
 if(signed.error||!signed.data?.signedUrl)return c.fail('DOWNLOAD_FAILED',503);
 return c.json({evidenceId:e.id,assetId:e.asset_id,url:signed.data.signedUrl,sha256:e.sha256,sizeBytes:Number(e.size_bytes),contentType:e.content_type||'application/octet-stream',filename:e.original_filename||'original-evidence',expiresIn:60});
}
