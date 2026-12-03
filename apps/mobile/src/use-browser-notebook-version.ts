import { useSyncExternalStore } from 'react';
import { nativeNotebookRevision,subscribeNativeNotebook } from './native-offline-state';
export function useBrowserNotebookVersion(){return useSyncExternalStore(subscribeNativeNotebook,nativeNotebookRevision,()=>0);}
