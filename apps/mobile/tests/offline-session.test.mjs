import test from 'node:test';
import assert from 'node:assert/strict';
import {validOfflineSessionTicket} from '../src/offline-session-policy.ts';
import {createAutomaticWebVault,resumeDeviceWebVault} from '../src/web-vault-core.ts';
const id=n=>`${String(n).padStart(8,'0')}-1111-4111-8111-111111111111`,now=1800000000000;
const owner={project:'https://example.invalid/functions/v1/asset-v-api',userId:id(1),entityId:id(2)};
const user={id:owner.userId,email:'field@example.invalid',displayName:'Field assessor',role:'Field Verifier',permissions:['verification.write'],mustChangePassword:false};
const ticket={version:1,owner,email:user.email,role:user.role,permissions:user.permissions,tokenHash:'hash-of-the-verified-session',expiresAt:now+12*60*60*1000,preparedAt:new Date(now).toISOString()};
test('device recovery is tied to the same verified session, workspace, role and original 12-hour expiry',()=>{
 const valid=(value=ticket,who=owner,principal=user,hash=ticket.tokenHash,expiry=ticket.expiresAt,time=now)=>validOfflineSessionTicket(value,who,principal,hash,expiry,time);
 assert.equal(valid(),true);assert.equal(valid(ticket,{...owner,entityId:id(9)}),false);assert.equal(valid(ticket,{...owner,project:'https://other.invalid'}),false);assert.equal(valid(ticket,owner,{...user,id:id(9)}),false);
 assert.equal(valid(ticket,owner,{...user,role:'Viewer',permissions:[]}),false);assert.equal(valid(ticket,owner,{...user,mustChangePassword:true}),false);assert.equal(valid(ticket,owner,user,'other-session'),false);
 assert.equal(valid(ticket,owner,user,ticket.tokenHash,ticket.expiresAt+1),false);assert.equal(valid(ticket,owner,user,ticket.tokenHash,ticket.expiresAt,ticket.expiresAt),false);assert.equal(valid({...ticket,owner:{project:3}}),false);
});
function database(){const headers=new Map(),rows=new Map();return {headersMap:headers,header:async id=>headers.get(id),headers:async()=>[...headers.values()],addHeader:async value=>headers.set(value.id,value),replaceHeader:async(value,expected)=>{if((headers.get(value.id)?.automatic?.generation||0)!==expected)throw Error('changed');headers.set(value.id,value);},rows:async scope=>[...rows.values()].filter(row=>row.scope===scope),row:async id=>rows.get(id),compareWrite:async(row,expected)=>{if((rows.get(row.key)?.generation||0)!==expected)throw Error('changed');rows.set(row.key,row);},compareDelete:async()=>{throw Error('must preserve records');}};}
test('device-session recovery reopens current encrypted data without keeping the account password or extending the access wrapper',async()=>{
 const db=database(),first=await createAutomaticWebVault(db,owner,user.email,user.displayName,'Current account password!',user.role);await first.writeJSON('draft:one',{notes:'Retained field original'},0);
 const material=first.deviceSessionMaterial(),header=[...db.headersMap.values()][0],before=structuredClone(header),identity=first.identity;first.lock();
 const reopened=await resumeDeviceWebVault(db,identity,material,header.automatic.generation);assert.equal((await reopened.readJSON('draft:one')).data.notes,'Retained field original');assert.deepEqual([...db.headersMap.values()][0],before);assert.equal(reopened.identity.password,undefined);
 material.fill(0);reopened.lock();
});
test('password-wrapper changes, blocked offline access and wrong device keys cannot recover a notebook',async()=>{
 const db=database(),vault=await createAutomaticWebVault(db,owner,user.email,user.displayName,'Current account password!',user.role),material=vault.deviceSessionMaterial(),header=[...db.headersMap.values()][0];
 await assert.rejects(resumeDeviceWebVault(db,vault.identity,Array(32).fill(0),header.automatic.generation));
 await assert.rejects(resumeDeviceWebVault(db,vault.identity,material,header.automatic.generation+1),/changed/);
 db.headersMap.set(header.id,{...header,automatic:{...header.automatic,blocked:true}});await assert.rejects(resumeDeviceWebVault(db,vault.identity,material,header.automatic.generation),/changed/);
 material.fill(0);vault.lock();
});
