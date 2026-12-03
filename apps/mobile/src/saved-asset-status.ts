import {readOfflineAssetRecords} from './evidence-vault';
import {savedAssetStatus} from './field-work-status';
import type {VaultOwner} from './workflows';
export async function readSavedAssetStatus(owner:VaultOwner){return savedAssetStatus(await readOfflineAssetRecords(owner));}
