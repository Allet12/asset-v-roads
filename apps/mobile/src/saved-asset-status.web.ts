import {browserVaultFor} from './browser-vault-state.web';
import {savedAssetStatus} from './field-work-status';
import type {VaultOwner} from './workflows';
export async function readSavedAssetStatus(owner:VaultOwner){
 const vault=await browserVaultFor(owner);if(!vault)throw Error('Unlock the saved local notebook first.');
 const rows=await vault.listJSON('asset:');const result=savedAssetStatus(rows.items);return {...result,unreadable:result.unreadable+rows.unrecoverable.length};
}
