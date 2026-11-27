import { useSyncExternalStore } from 'react';
import { browserVaultRevision,subscribeBrowserVault } from './browser-vault-state.web';
export function useBrowserNotebookVersion(){return useSyncExternalStore(subscribeBrowserVault,browserVaultRevision,()=>0);}
