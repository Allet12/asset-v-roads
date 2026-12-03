const listeners=new Set<()=>void>();
const changes=new Set<()=>void>();
export function notifyRoadMetadataChanged(){for(const listener of changes)listener();}
export function subscribeRoadMetadataChanges(listener:()=>void){changes.add(listener);return ()=>{changes.delete(listener);};}
export function notifyRoadMetadataQueued(){notifyRoadMetadataChanged();for(const listener of listeners)listener();}
export function subscribeRoadMetadataQueue(listener:()=>void){listeners.add(listener);return ()=>{listeners.delete(listener);};}
