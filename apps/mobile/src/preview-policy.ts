export type RolePreview={name:string;permissions:string[]};
let preview:RolePreview|null=null;const listeners=new Set<()=>void>();
export const getRolePreview=()=>preview;
export const mutationsBlocked=()=>preview!==null;
export const subscribeRolePreview=(listener:()=>void)=>{listeners.add(listener);return ()=>{listeners.delete(listener);};};
export function setRolePreview(value:RolePreview|null){preview=value?{name:value.name,permissions:[...value.permissions]}:null;for(const listener of listeners)listener();}
export function requireMutableWorkspace(){if(mutationsBlocked())throw new Error('Read-only role preview is active. Exit preview before saving or sending records.');}
