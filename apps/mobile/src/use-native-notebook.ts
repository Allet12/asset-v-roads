import { useSyncExternalStore } from 'react';
import { getNativeNotebook,subscribeNativeNotebook } from './native-offline-state';
export function useNativeNotebook(){return useSyncExternalStore(subscribeNativeNotebook,getNativeNotebook,()=>undefined);}
