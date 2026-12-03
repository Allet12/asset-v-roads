import {rememberOfflineSession,resumeOfflineSession,clearOfflineSessionTicket} from './offline-session-ticket';
import {warmMapSdk} from './warm-maps';
import { prepareAutomaticOffline,unlockAutomaticOffline,cacheAutomaticAsset,refreshAutomaticBiometrics,offlineAccountMatches,forgetAutomaticOffline } from './automatic-offline';
import { signInOrUnlock,assignmentAssets } from './automatic-offline-policy';
import { setRolePreview } from './preview-policy';
import { lockLocalNotebook } from './local-notebook-access';
import { useRolePreview } from './use-role-preview';
import { disableBackgroundSync } from './background-sync';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { ApiError, createApi, type Session, type Road } from './api';
import { apiConfig } from './config';
import {readDeviceState,writeDeviceState} from './device-state';
import {rememberedSession,validRememberedSession,type RememberedSession} from './session-lifetime';
import {clearRemoteCache,readRemote,primeRemote,cachedRemote} from './remote-cache';
import {preloadLanding} from './landing-preload';

export const api = createApi(apiConfig);
type Auth = {
  session: Session | null; checking: boolean; restoring:boolean; notice: string;
  signIn: (email: string, password: string) => Promise<'online'|'offline'>;
  offlineNotice:string;reportOfflineStatus:(message:string)=>void;
  signOut: () => Promise<void>; expire: (token: string) => void;
  selectedRoad: Road | null; selectRoad: (road: Road) => void;
  activateAccount:(proof:string,password:string)=>Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
};
const Context = createContext<Auth | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  // Passwords are never retained. Native credentials use SecureStore; browser
  // session state uses an encrypted device store. Server expiry stays authoritative.
  const [session, setSession] = useState<Session | null>(null);
  const current = useRef<Session | null>(null);
  const [checking, setChecking] = useState(false);
  const [restoring,setRestoring]=useState(true);
  const savedLifetime=useRef<RememberedSession|null>(null);
  const persistSession=async(value:Session,fresh=false)=>{const record=fresh||!savedLifetime.current?rememberedSession(apiConfig.baseUrl,value):{...savedLifetime.current,session:value};savedLifetime.current=record;await writeDeviceState('session',record);};
  const warm=useCallback((value:Session)=>{
    warmMapSdk();const token=value.sessionToken,valid=()=>current.current?.sessionToken===token;
    const snapshot:{project:string;token:string;userId:string;at:number;dashboard?:unknown;lengths?:unknown;overview?:unknown;times:Record<string,number>}={project:apiConfig.baseUrl,token,userId:value.user.id,at:Date.now(),times:{}};
    for(const [field,key] of [['dashboard','dashboard'],['lengths','network-length-summary'],['overview','network-overview']] as const){const entry=cachedRemote(token,key);if(entry?.data!==undefined){snapshot[field]=entry.data;snapshot.times[field]=entry.at;}}
    void preloadLanding({dashboard:()=>readRemote(token,'dashboard',signal=>api.dashboard(token,signal)),lengths:()=>readRemote(token,'network-length-summary',signal=>api.networkLengthSummary(token,signal)),overview:()=>readRemote(token,'network-overview',signal=>api.networkOverview(token,signal))},async(key,data)=>{snapshot[key]=data;snapshot.times[key]=Date.now();if(valid())await writeDeviceState('landing-cache',{...snapshot,times:{...snapshot.times}});},valid);
  },[]);
  const [notice, setNotice] = useState('');
  const [offlineNotice,setOfflineNotice]=useState('');
  const signInAttempt=useRef(0);
  const [selectedRoad, selectRoad] = useState<Road | null>(null);
  const assign = useCallback((value: Session | null) => { if(!value||current.current?.sessionToken!==value.sessionToken){clearRemoteCache();setRolePreview(null);if(!value||value.user.mustChangePassword||!offlineAccountMatches(value.user.id,apiConfig.baseUrl))lockLocalNotebook();} if (!value || current.current?.user.id !== value.user.id) selectRoad(null); current.current = value; setSession(value); }, []);
  const expire = useCallback((token: string) => {
    if (current.current?.sessionToken === token) {savedLifetime.current=null;void writeDeviceState('session',null).catch(()=>{});void writeDeviceState('landing-cache',null).catch(()=>{}); const user=current.current.user;void forgetAutomaticOffline(apiConfig.baseUrl,user.email).catch(()=>{});void disableBackgroundSync().catch(()=>{}); assign(null); setNotice('Your session has expired. Please sign in again.'); }
  }, [assign]);
  const signIn = async (email: string, password: string) => {
    const attempt=++signInAttempt.current;
    return signInOrUnlock(email,password,{
      login:api.login,
      offline:async(address,secret)=>{if(attempt!==signInAttempt.current)throw new Error('Sign-in cancelled.');await unlockAutomaticOffline(apiConfig.baseUrl,address,secret);},
      online:async(next,secret)=>{
        if(attempt!==signInAttempt.current)throw new Error('Sign-in cancelled.');
        await disableBackgroundSync();if(attempt!==signInAttempt.current)throw new Error('Sign-in cancelled.');setNotice('');assign(next);void writeDeviceState('recent-login',{email:next.user.email}).catch(()=>{});warm(next);await persistSession(next,true).catch(()=>{});setOfflineNotice('Preparing encrypted offline access...');
        if(next.user.mustChangePassword){setOfflineNotice('Complete your password change to prepare offline access.');return;}
        try{
          const workspace=await api.workspace(next.sessionToken);
          const owner={project:apiConfig.baseUrl.replace(/\/$/,''),entityId:workspace.id,userId:next.user.id};
          const valid=()=>current.current?.sessionToken===next.sessionToken&&attempt===signInAttempt.current;
          if(!valid())return;
          await refreshAutomaticBiometrics(owner,next.user);
          const message=await prepareAutomaticOffline(owner,next.user,secret,valid);
          if(!valid())return;setOfflineNotice(message);if(savedLifetime.current)await rememberOfflineSession(owner,next.user,next.sessionToken,savedLifetime.current.expiresAt).catch(()=>{});
          // Fetch at most ten active assigned assets, not the whole road register.
          void (async()=>{try{const page=await api.assignments(next.sessionToken);for(const id of assignmentAssets(page.items,next.user.id)){if(!valid())return;try{const asset=await api.asset360(next.sessionToken,id);if(valid())await cacheAutomaticAsset(owner,asset);}catch{/* One unavailable road must not hide other assignments. */}}}catch{/* Assignments are optional; opened roads are still saved automatically. */}})();
        }catch(error){if(error instanceof ApiError&&[401,403].includes(error.status)&&current.current?.sessionToken===next.sessionToken){await forgetAutomaticOffline(apiConfig.baseUrl,next.user.email).catch(()=>{});assign(null);throw error;}if(current.current?.sessionToken===next.sessionToken)setOfflineNotice(error instanceof Error?'Offline access not ready: '+error.message:'Offline access is not ready. Retry online.');}
      }
    });
  };
  const activateAccount=async(proof:string,password:string)=>{const next=await api.activateInvitation(proof,password);await disableBackgroundSync();setNotice('');assign(next);warm(next);await persistSession(next,true).catch(()=>{});void writeDeviceState('recent-login',{email:next.user.email}).catch(()=>{});try{const workspace=await api.workspace(next.sessionToken);const owner={userId:next.user.id,entityId:workspace.id,project:apiConfig.baseUrl.replace(/\/$/,'')};setOfflineNotice(await prepareAutomaticOffline(owner,next.user,password,()=>current.current?.sessionToken===next.sessionToken));if(savedLifetime.current)await rememberOfflineSession(owner,next.user,next.sessionToken,savedLifetime.current.expiresAt).catch(()=>{});}catch{setOfflineNotice('Account activated. Sign in online once more to prepare offline access.');}};
  const changePassword = async (currentPassword: string, newPassword: string) => {
    const saved = current.current;
    if (!saved) throw new ApiError('UNAUTHENTICATED', 401);
    await api.changePassword(saved.sessionToken, currentPassword, newPassword);
    const user = await api.me(saved.sessionToken);
    if (user.mustChangePassword) throw new ApiError('INVALID_RESPONSE');
    if (current.current?.sessionToken === saved.sessionToken) {
      assign({ ...saved, user });
      await persistSession({...saved,user}).catch(()=>{});
      try{const workspace=await api.workspace(saved.sessionToken);const owner={userId:user.id,entityId:workspace.id,project:apiConfig.baseUrl.replace(/\/$/,'')};await refreshAutomaticBiometrics(owner,user);setOfflineNotice(await prepareAutomaticOffline(owner,user,newPassword,()=>current.current?.sessionToken===saved.sessionToken));if(savedLifetime.current)await rememberOfflineSession(owner,user,saved.sessionToken,savedLifetime.current.expiresAt).catch(()=>{});}catch{setOfflineNotice('Password changed online. Sign in again to refresh offline access; existing work was preserved.');}
    }
  };
  const signOut = async () => {
    const token = current.current?.sessionToken,email=current.current?.user.email;
    signInAttempt.current++;savedLifetime.current=null;assign(null);if(email)await clearOfflineSessionTicket(apiConfig.baseUrl,email).catch(()=>{});await writeDeviceState('session',null).catch(()=>{});await writeDeviceState('landing-cache',null).catch(()=>{});setOfflineNotice(''); setNotice('Signed out on this device.');
    try{await disableBackgroundSync();}catch{setNotice('Signed out locally. Background consent could not be fully cleared; its short-lived server session will expire.');}
    if (token) {
      try { await api.logout(token); }
      catch { setNotice('Signed out on this device. Server revocation could not be confirmed; the server session will expire automatically.'); }
    }
  };
  useEffect(()=>{
    let alive=true;const attempt=signInAttempt.current;let remembered:RememberedSession|null=null;
    void(async()=>{try{
      const saved=remembered=await readDeviceState<RememberedSession>('session');
      if(!validRememberedSession(saved,apiConfig.baseUrl)){await writeDeviceState('session',null);return;}
      if(!saved||!alive||attempt!==signInAttempt.current)return;
      warmMapSdk();const [user,workspace]=await Promise.all([api.me(saved.session.sessionToken),api.workspace(saved.session.sessionToken)]);
      if(user.id!==saved.session.user.id)throw new ApiError('UNAUTHENTICATED',401);
      const cache=await readDeviceState<{project:string;token:string;userId:string;at:number;dashboard:{entity?:{id?:string}};lengths:unknown;overview:unknown;times?:Record<string,number>}>('landing-cache').catch(()=>null);
      if(!alive||attempt!==signInAttempt.current)return;
      savedLifetime.current=saved;const restored={...saved.session,user};assign(restored);
      const valid=()=>alive&&attempt===signInAttempt.current&&current.current?.sessionToken===restored.sessionToken;
      const owner={project:apiConfig.baseUrl.replace(/\/$/,''),entityId:workspace.id,userId:user.id};
      const opened=await resumeOfflineSession(owner,user,restored.sessionToken,saved.expiresAt,valid).catch(()=>false);
      if(!valid())return;if(opened)setOfflineNotice('Offline access ready. Opened roads are saved automatically.');
      if(cache&&cache.project===apiConfig.baseUrl&&cache.token===restored.sessionToken&&cache.userId===user.id&&cache.dashboard?.entity?.id===workspace.id&&saved.session.user.role===user.role&&JSON.stringify(saved.session.user.permissions)===JSON.stringify(user.permissions)){
        if(cache.dashboard!==undefined)primeRemote(restored.sessionToken,'dashboard',cache.dashboard,cache.times?.dashboard??cache.at);
        if(cache.lengths!==undefined)primeRemote(restored.sessionToken,'network-length-summary',cache.lengths,cache.times?.lengths??cache.at);
        if(cache.overview!==undefined)primeRemote(restored.sessionToken,'network-overview',cache.overview,cache.times?.overview??cache.at);
      }
      warm(restored);
    }catch(error){if(alive&&attempt===signInAttempt.current&&error instanceof ApiError&&[401,403].includes(error.status)){
      if(remembered?.session.user.email)await forgetAutomaticOffline(apiConfig.baseUrl,remembered.session.user.email).catch(()=>{});
      await writeDeviceState('session',null).catch(()=>{});
    }}finally{if(alive)setRestoring(false);}})();return ()=>{alive=false;};
  },[assign,warm]);
  useEffect(()=>{const saved=savedLifetime.current;if(!session||!saved)return;const close=()=>{if(current.current?.sessionToken!==session.sessionToken)return;savedLifetime.current=null;assign(null);void writeDeviceState('session',null).catch(()=>{});void writeDeviceState('landing-cache',null).catch(()=>{});void disableBackgroundSync().catch(()=>{});setNotice('Your session has expired. Please sign in again.');};const delay=saved.expiresAt-Date.now();if(delay<=0){close();return;}const timer=setTimeout(close,delay);return ()=>clearTimeout(timer);},[session?.sessionToken,assign]);
  useEffect(() => {
    let validating = false;
    const subscription = AppState.addEventListener('change', async state => {
      const saved = current.current;
      if (state !== 'active' || !saved || validating) return;
      validating = true; setChecking(true);
      try {
        const user = await api.me(saved.sessionToken);
        if (current.current?.sessionToken === saved.sessionToken) {
          if(user.role!==saved.user.role||JSON.stringify(user.permissions)!==JSON.stringify(saved.user.permissions)||user.mustChangePassword){clearRemoteCache();lockLocalNotebook();void forgetAutomaticOffline(apiConfig.baseUrl,user.email).catch(()=>{});setOfflineNotice('Account access changed. Sign in online again to refresh offline permissions.');}
          assign({ ...saved, user });
        }
      } catch (error) {
        if (current.current?.sessionToken === saved.sessionToken) {
          if(error instanceof ApiError && (error.status === 401||error.status===403)){void forgetAutomaticOffline(apiConfig.baseUrl,saved.user.email).catch(()=>{});void disableBackgroundSync().catch(()=>{});assign(null);setNotice('Your session has expired. Please sign in again.');}else{setNotice('Connection unavailable. Local drafts remain accessible; reconnect to confirm server actions.');}
        }
      } finally { validating = false; setChecking(false); }
    });
    return () => subscription.remove();
  }, [assign]);
  return <Context.Provider value={{ session, checking, restoring, notice, offlineNotice, reportOfflineStatus:setOfflineNotice, signIn, signOut, expire, selectedRoad, selectRoad, changePassword, activateAccount }}>{children}</Context.Provider>;
}
export function useSession() {
  const value = useContext(Context);
  const preview=useRolePreview();
  if (!value) throw new Error('SessionProvider is required');
  return {...value,actualUser:value.session?.user,preview,session:value.session&&preview?{...value.session,user:{...value.session.user,role:preview.name,permissions:preview.permissions}}:value.session};
}
