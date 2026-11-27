import { useEffect } from 'react';
import { AppState } from 'react-native';
import { lockNativeNotebook } from './native-offline-state';
export function NativeOfflineLifecycle(){useEffect(()=>{let leftAt:number|undefined;const listener=AppState.addEventListener('change',state=>{if(state==='background'){leftAt=Date.now();}else if(state==='active'&&leftAt!=null){if(Date.now()-leftAt>=5*60*1000)lockNativeNotebook();leftAt=undefined;}});return ()=>listener.remove();},[]);return null;}
