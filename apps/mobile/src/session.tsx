import { setRolePreview } from './preview-policy';
import { lockLocalNotebook } from './local-notebook-access';
import { useRolePreview } from './use-role-preview';
import { disableBackgroundSync } from './background-sync';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { ApiError, createApi, type Session, type Road } from './api';
import { apiConfig } from './config';

export const api = createApi(apiConfig);
type Auth = {
  session: Session | null; checking: boolean; notice: string;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>; expire: (token: string) => void;
  selectedRoad: Road | null; selectRoad: (road: Road) => void;
  activateAccount:(proof:string,password:string)=>Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
};
const Context = createContext<Auth | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  // Intentionally memory-only: no passwords or bearer tokens in AsyncStorage/localStorage.
  const [session, setSession] = useState<Session | null>(null);
  const current = useRef<Session | null>(null);
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState('');
  const [selectedRoad, selectRoad] = useState<Road | null>(null);
  const assign = useCallback((value: Session | null) => { if(!value||current.current?.sessionToken!==value.sessionToken){setRolePreview(null);lockLocalNotebook();} if (!value || current.current?.user.id !== value.user.id) selectRoad(null); current.current = value; setSession(value); }, []);
  const expire = useCallback((token: string) => {
    if (current.current?.sessionToken === token) { void disableBackgroundSync().catch(()=>{}); assign(null); setNotice('Your session has expired. Please sign in again.'); }
  }, [assign]);
  const signIn = async (email: string, password: string) => {
    const next = await api.login(email, password);
    await disableBackgroundSync();
    setNotice(''); assign(next);
  };
  const activateAccount=async(proof:string,password:string)=>{const next=await api.activateInvitation(proof,password);await disableBackgroundSync();setNotice('');assign(next);};
  const changePassword = async (currentPassword: string, newPassword: string) => {
    const saved = current.current;
    if (!saved) throw new ApiError('UNAUTHENTICATED', 401);
    await api.changePassword(saved.sessionToken, currentPassword, newPassword);
    const user = await api.me(saved.sessionToken);
    if (user.mustChangePassword) throw new ApiError('INVALID_RESPONSE');
    if (current.current?.sessionToken === saved.sessionToken) assign({ ...saved, user });
  };
  const signOut = async () => {
    const token = current.current?.sessionToken;
    assign(null); setNotice('Signed out on this device.');
    try{await disableBackgroundSync();}catch{setNotice('Signed out locally. Background consent could not be fully cleared; its short-lived server session will expire.');}
    if (token) {
      try { await api.logout(token); }
      catch { setNotice('Signed out on this device. Server revocation could not be confirmed; the server session will expire automatically.'); }
    }
  };
  useEffect(() => {
    let validating = false;
    const subscription = AppState.addEventListener('change', async state => {
      const saved = current.current;
      if (state !== 'active' || !saved || validating) return;
      validating = true; setChecking(true);
      try {
        const user = await api.me(saved.sessionToken);
        if (current.current?.sessionToken === saved.sessionToken) {
          assign({ ...saved, user });
        }
      } catch (error) {
        if (current.current?.sessionToken === saved.sessionToken) {
          if(error instanceof ApiError && error.status === 401){void disableBackgroundSync().catch(()=>{});assign(null);setNotice('Your session has expired. Please sign in again.');}else{setNotice('Connection unavailable. Local drafts remain accessible; reconnect to confirm server actions.');}
        }
      } finally { validating = false; setChecking(false); }
    });
    return () => subscription.remove();
  }, [assign]);
  return <Context.Provider value={{ session, checking, notice, signIn, signOut, expire, selectedRoad, selectRoad, changePassword, activateAccount }}>{children}</Context.Provider>;
}
export function useSession() {
  const value = useContext(Context);
  const preview=useRolePreview();
  if (!value) throw new Error('SessionProvider is required');
  return {...value,actualUser:value.session?.user,preview,session:value.session&&preview?{...value.session,user:{...value.session.user,role:preview.name,permissions:preview.permissions}}:value.session};
}
