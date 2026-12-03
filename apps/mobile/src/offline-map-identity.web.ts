import {useBrowserVault} from './use-browser-vault.web';
import {getBrowserVault} from './browser-vault-state.web';
import type {VaultOwner} from './workflows';
export function useOfflineMapIdentity(){return useBrowserVault()?.identity;}
export function offlineMapOwnerMatches(owner:VaultOwner){const current=getBrowserVault()?.identity.owner;return !!current&&current.userId===owner.userId&&current.entityId===owner.entityId&&current.project.replace(/\/$/,'')===owner.project.replace(/\/$/,'');}
export function assertOfflineMapOwner(owner:VaultOwner){if(!offlineMapOwnerMatches(owner))throw Error('Unlock this account’s offline workspace before opening its saved map.');}
