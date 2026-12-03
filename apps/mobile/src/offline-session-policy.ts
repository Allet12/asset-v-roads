import type {VaultOwner} from './workflows';
import type {User} from './api';
export type OfflineSessionTicket={version:1;owner:VaultOwner;email:string;role:string;permissions:string[];tokenHash:string;expiresAt:number;generation?:number;material?:number[];preparedAt:string};
export function validOfflineSessionTicket(ticket:OfflineSessionTicket|null,owner:VaultOwner,user:User,tokenHash:string,expiresAt:number,now=Date.now()){
 return !!ticket&&ticket.version===1&&typeof ticket.owner?.project==='string'&&ticket.owner.project.replace(/\/$/,'')===owner.project.replace(/\/$/,'')&&ticket.owner.userId===owner.userId&&ticket.owner.entityId===owner.entityId&&owner.userId===user.id&&ticket.email===user.email.trim().toLowerCase()&&ticket.role===user.role&&Array.isArray(ticket.permissions)&&ticket.permissions.every(value=>typeof value==='string')&&JSON.stringify([...ticket.permissions].sort())===JSON.stringify([...user.permissions].sort())&&ticket.tokenHash===tokenHash&&ticket.expiresAt===expiresAt&&Number.isFinite(expiresAt)&&expiresAt>now&&expiresAt-now<=12*60*60*1000&&!user.mustChangePassword&&Number.isFinite(Date.parse(ticket.preparedAt));
}
