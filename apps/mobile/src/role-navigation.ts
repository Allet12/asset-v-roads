import type {User} from './api';
import {can} from './workflows.ts';
import type {WebsiteIconName} from './website-icon-data';
export type RoleAction={id:string;label:string;icon:WebsiteIconName;href:string;cap?:string;write?:boolean};
const items:Record<string,RoleAction>={
 home:{id:'home',label:'Home',icon:'home',href:'/',cap:'command.read'},
 roads:{id:'roads',label:'Roads',icon:'database',href:'/roads',cap:'assets.read'},
 camera:{id:'camera',label:'Camera',icon:'camera',href:'/scan',cap:'verification.write',write:true},
 status:{id:'status',label:'Status',icon:'chart',href:'/field-status',cap:'verification.read'},
 assess:{id:'assess',label:'Assess',icon:'scan',href:'/capture',cap:'verification.read'},
 issues:{id:'issues',label:'Issues',icon:'alert',href:'/issues',cap:'exceptions.read'},
 risk:{id:'risk',label:'Risk',icon:'alert',href:'/issues',cap:'exceptions.read'},
 gis:{id:'gis',label:'Maps',icon:'map',href:'/map',cap:'gis.read'},
 validation:{id:'validation',label:'Validate',icon:'refresh',href:'/rrams',cap:'reconciliation.read'},
 costs:{id:'costs',label:'Costs',icon:'chart',href:'/rrams',cap:'reports.read'},
 reports:{id:'reports',label:'Reports',icon:'chart',href:'/reports',cap:'reports.read'},
 evidence:{id:'evidence',label:'Evidence',icon:'file',href:'/reports?section=audit',cap:'audit.read'},
 audit:{id:'audit',label:'Audit',icon:'shield',href:'/reports?section=audit',cap:'audit.read'},
 users:{id:'users',label:'Users',icon:'users',href:'/administration?section=users',cap:'admin.read'},
 sync:{id:'sync',label:'Sync',icon:'refresh',href:'/offline'},
 more:{id:'more',label:'More',icon:'layers',href:'/more'}
};
export const ROLE_NAV_PROFILES:Record<string,readonly string[]>={field:['home','roads','camera','assess','status'],asset:['home','roads','issues','validation','reports'],engineering:['home','assess','gis','reports','audit'],supervisor:['home','roads','issues','reports','audit'],gis:['home','gis','roads','validation','reports'],finance:['home','validation','costs','reports','audit'],audit:['home','evidence','issues','validation','reports'],executive:['home','risk','gis','reports','audit'],admin:['home','users','audit','reports','sync'],fallback:['home','roads','gis','reports','more']};
export function navigationProfile(role:string){
 const value=role.toLowerCase().replace(/\s+/g,' ').trim();
 if(/system administrator|administrator|platform admin|sysadmin/.test(value))return 'admin';
 if(/internal audit|auditor|assurance officer/.test(value))return 'audit';
 if(/executive|municipal manager|chief financial officer|director|mayor|mm\b/.test(value))return 'executive';
 if(/finance|accountant|budget|asset accounting/.test(value))return 'finance';
 if(/gis|geospatial|spatial|mapping technician|cartograph/.test(value))return 'gis';
 if(/supervisor|approver|checker|technical reviewer|senior reviewer/.test(value))return 'supervisor';
 if(/engineer|civil|technical officer|pavement specialist|roads technician/.test(value))return 'engineering';
 if(/asset manager|asset custodian|register manager/.test(value))return 'asset';
 if(/field|verifier|inspector|capturer|data collector|surveyor|enumerator/.test(value))return 'field';
 return 'fallback';
}
// Ordering is UI only. Every read/write still uses the existing authenticated API.
export function roleActions(user:User,{preview=false,engineeringInRrams=true}={}){
 const profile=navigationProfile(user.role),chosen:RoleAction[]=[];
 const available=(item:RoleAction)=>{
  if(engineeringInRrams&&['validation','costs'].includes(item.id))return false;
  if(preview&&['camera','status'].includes(item.id))return false;
  if(!item.cap)return true;
  if(item.id==='users'&&!['System Administrator','Administrator'].includes(user.role))return false;
  if(user.permissions.length)return can(user,item.cap)||item.id==='home'&&can(user,'dashboard.read');
  if(item.write)return can(user,item.cap);
  // Preserve existing read navigation on older known-role services that omit
  // their permission list. This does not add grants or bypass server checks.
  return profile!=='fallback'||user.role.toLowerCase()==='viewer';
 };
 for(const id of [...ROLE_NAV_PROFILES[profile],'roads','camera','assess','issues','validation','gis','reports','audit','sync','more']){
  const item=items[id];if(chosen.length===5)break;
  if(!item||!available(item)||chosen.some(other=>other.id===id||other.href===item.href))continue;
  chosen.push(item);
 }
 if(chosen.length<5&&!chosen.some(item=>item.id==='more'))chosen.push(items.more);
 return chosen;
}
export function navigationSelected(action:RoleAction,pathname:string,section?:string){
 if(action.href==='/map')return pathname==='/map'||pathname==='/network-map';
 if(action.href.startsWith('/reports'))return pathname==='/reports'&&(action.href.includes('section=audit')?section==='audit':section!=='audit');
 return action.href.split('?')[0]===pathname;
}
