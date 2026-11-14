import {useSyncExternalStore} from 'react';
import {getRolePreview,subscribeRolePreview} from './preview-policy';
export const useRolePreview=()=>useSyncExternalStore(subscribeRolePreview,getRolePreview,getRolePreview);
