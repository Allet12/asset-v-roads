import {readDeviceState,writeDeviceState} from './device-state';
import {requireMutableWorkspace} from './preview-policy';
import type {TrackState} from './field-track';
export type TrackOwner={project:string;userId:string;assetId:string};
const key=(owner:TrackOwner)=>'field-track:'+JSON.stringify([owner.project,owner.userId,owner.assetId]);
let writes=Promise.resolve();
export async function readTrack(owner:TrackOwner){await writes.catch(()=>{});const row=await readDeviceState<TrackState>(key(owner));if(row&&(row.version!==1||row.project!==owner.project||row.userId!==owner.userId||row.assetId!==owner.assetId))throw Error('Field track identity does not match this account.');return row;}
export function writeTrack(owner:TrackOwner,value:TrackState){requireMutableWorkspace();const work=writes.catch(()=>{}).then(async()=>{if(value.project!==owner.project||value.userId!==owner.userId||value.assetId!==owner.assetId)throw Error('Field track identity does not match this account.');await writeDeviceState(key(owner),value);});writes=work;return work;}
