import type {Session} from './api';
export const SESSION_LIFETIME=12*60*60*1000;
export type RememberedSession={project:string;issuedAt:number;expiresAt:number;session:Session};
export function rememberedSession(project:string,session:Session,now=Date.now()):RememberedSession{return {project,issuedAt:now,expiresAt:now+SESSION_LIFETIME,session};}
export function validRememberedSession(value:RememberedSession|null,project:string,now=Date.now()){return !!value&&value.project===project&&Number.isFinite(value.issuedAt)&&Number.isFinite(value.expiresAt)&&value.issuedAt<=now&&value.expiresAt>now&&value.expiresAt-value.issuedAt===SESSION_LIFETIME&&typeof value.session?.sessionToken==='string'&&value.session.sessionToken.length>0&&typeof value.session.user?.id==='string';}
