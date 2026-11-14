import { useCallback } from 'react';
import { Text } from 'react-native';
import { Action, Card } from './components';
import { api, useSession } from './session';
import { useRemote } from './use-remote';
import { shareOriginal } from './device-actions';
import { LoadState, OperationNotice, useOperation } from './workspace-ui';
export function OriginalEvidence({assetId,ids}:{assetId:string;ids?:string[]}){
 const {session}=useSession();const token=session?.sessionToken||'';const op=useOperation();
 const load=useCallback((signal:AbortSignal)=>api.assetRecords(token,assetId,'documents',signal),[token,assetId]);const remote=useRemote('originals:'+assetId,token,load);
 const capabilitiesLoad=useCallback((signal:AbortSignal)=>api.mobileCapabilities(token,signal),[token]);const capabilities=useRemote('original-capabilities',token,capabilitiesLoad);
 return <Card title="Original evidence"><LoadState {...remote}/><Text>Original files are hash-checked before sharing. Original inspection will become available after the workspace service update.</Text>{remote.data?.filter(row=>row.status==='Stored'&&(!ids||ids.includes(String(row.id)))).map(row=><Action key={String(row.id)} label={'Inspect original: '+String(row.original_filename||row.id)} disabled={op.busy||op.uncertain||!capabilities.data?.evidenceDownloadTickets} onPress={()=>{void op.run(async()=>{const result=await api.evidenceDownload(token,String(row.id),assetId);if(result.sha256!==row.sha256)throw new Error('Evidence hash changed. Reload the metadata.');await shareOriginal(result.bytes,result.sha256,result.filename,result.contentType);},'Original integrity checked; file opened for inspection.');}}/>)}<OperationNotice operation={op}/></Card>;
}
