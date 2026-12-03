import {ApiError} from './api-error.ts';
const safeCodes=new Set(['NETWORK_LENGTHS_UNAVAILABLE','NETWORK_LENGTHS_TIMEOUT','NETWORK_LENGTHS_PERMISSION',
 'NETWORK_LENGTHS_FUNCTION_MISSING','NETWORK_LENGTHS_INVALID_RESPONSE','AUTH_UNAVAILABLE','ORIGIN_NOT_ALLOWED','METHOD_NOT_ALLOWED',
 'NOT_FOUND','FORBIDDEN','PASSWORD_CHANGE_REQUIRED','BOOT_ERROR','WORKER_LIMIT','WORKER_ERROR']);
export async function networkSummaryError(response:Response){
 let code=response.status===401?'UNAUTHENTICATED':response.status===403?'FORBIDDEN':'NETWORK_LENGTHS_UNAVAILABLE';
 try{
  const body=await response.json();const candidate=body?.error??body?.code;
  if(response.status!==401&&typeof candidate==='string'&&safeCodes.has(candidate))code=candidate;
 }catch{/* A gateway HTML/empty response still retains its HTTP status. */}
 // Never expose raw server messages, request headers, URLs or credentials.
 return new ApiError(code,response.status);
}
