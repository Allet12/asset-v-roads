import { ApiError } from './api-error.ts';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function scanTarget(raw:string):{id?:string;query?:string}{
 const value=raw.trim();if(!value||value.length>2000)throw new ApiError('INVALID_SCAN',400);
 if(uuid.test(value))return {id:value};
 if(value.startsWith('{')){let data;try{data=JSON.parse(value);}catch{throw new ApiError('INVALID_SCAN',400);}if(data&&typeof data==='object'){if(uuid.test(String(data.assetId||data.id||'')))return {id:data.assetId||data.id};if(typeof data.assetTag==='string')return scanTarget(data.assetTag);}throw new ApiError('INVALID_SCAN',400);}
 if(/^https?:\/\//i.test(value)){const url=new URL(value);if(url.protocol!=='https:'||url.username||url.password||!['asset-v-roads.com','www.asset-v-roads.com'].includes(url.hostname))throw new ApiError('INVALID_SCAN',400);const id=url.searchParams.get('assetId')||url.pathname.match(/\/road\/([0-9a-f-]{36})\/?$/i)?.[1];if(id&&uuid.test(id))return {id};const tag=url.searchParams.get('assetTag')||url.searchParams.get('asset');if(tag)return scanTarget(tag);throw new ApiError('INVALID_SCAN',400);}
 if(value.length<2||! /^[\w .\/-]{2,80}$/.test(value))throw new ApiError('INVALID_SCAN',400);
 return {query:value};
}
