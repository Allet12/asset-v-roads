import {useNativeNotebook} from './use-native-notebook';
import {getNativeNotebook,assertNativeNotebook} from './native-offline-state';
import type {VaultOwner} from './workflows';
export const useOfflineMapIdentity=useNativeNotebook;
export function assertOfflineMapOwner(owner:VaultOwner){return assertNativeNotebook(owner);}
export function offlineMapOwnerMatches(owner:VaultOwner){const current=getNativeNotebook()?.owner;return !!current&&current.userId===owner.userId&&current.entityId===owner.entityId&&current.project.replace(/\/$/,'')===owner.project.replace(/\/$/,'');}
