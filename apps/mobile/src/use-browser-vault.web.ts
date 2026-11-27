import { useSyncExternalStore } from 'react';
import { browserVaultRevision,subscribeBrowserVault,getBrowserVault } from './browser-vault-state.web';
export function useBrowserVault(){useSyncExternalStore(subscribeBrowserVault,browserVaultRevision,browserVaultRevision);return getBrowserVault();}
