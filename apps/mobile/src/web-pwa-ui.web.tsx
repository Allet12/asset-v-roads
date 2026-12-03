import {listenForInstallPrompt} from './pwa-install';
﻿import {useEffect,useRef,useState} from 'react';
import {Text,View} from 'react-native';
import {Link,usePathname} from 'expo-router';
import {Action} from './components';
import {publicShellStatus} from './public-shell-status';
export function WebPwa(){
 useEffect(()=>listenForInstallPrompt(),[]);
 const [offline,setOffline]=useState(false),[status,setStatus]=useState('Preparing offline app files...'),[busy,setBusy]=useState(false);
 const path=usePathname(),alive=useRef(true);
 useEffect(()=>{
  alive.current=true;
  const network=()=>setOffline(!navigator.onLine);network();
  window.addEventListener('online',network);window.addEventListener('offline',network);
  const cleanup=()=>{alive.current=false;window.removeEventListener('online',network);window.removeEventListener('offline',network);};
  if(!('serviceWorker' in navigator)){setStatus('This browser cannot cache the app for offline reopening.');return cleanup;}
  if(__DEV__){setStatus('Offline app caching is enabled in exported web builds.');return cleanup;}
  void navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'}).then(async registration=>{
   if(registration.waiting){if(alive.current)setStatus('Updated app ready. Save work, then close all app tabs and reopen to update.');return;}
   await navigator.serviceWorker.ready;
   const result=await publicShellStatus();
   if(alive.current)setStatus(result.complete?'App files verified for offline use. Encrypted roads and drafts have their own readiness status.':`${result.cached} of ${result.total} app files ready. Repair missing files while online.`);
  }).catch(()=>{if(alive.current)setStatus('Offline app files could not be verified. Retry online; saved work is retained.');});
  return cleanup;
 },[]);
 async function repair(){
  if(busy||offline||__DEV__)return;
  setBusy(true);setStatus('Checking and repairing missing public app files...');
  try{const result=await publicShellStatus(true);if(alive.current)setStatus(result.complete?'App files verified for offline use. Saved roads and drafts were preserved.':`${result.cached} of ${result.total} app files ready. Retry online; saved work is retained.`);}
  catch(error){if(alive.current)setStatus(error instanceof Error?error.message:'Offline files could not be repaired. Saved work is retained.');}
  finally{if(alive.current)setBusy(false);}
 }
 if(!offline&&path!=='/offline')return null;
 return <View style={{padding:10,gap:8,backgroundColor:offline?'#fff0cf':'#eef9fa'}}><Text accessibilityLiveRegion="polite">{offline?'Offline - saved local work only.':status}</Text>{path==='/offline'&&!__DEV__&&<Action label={busy?'Repairing app files...':'Check / repair offline app files'} disabled={busy||offline} onPress={()=>void repair()}/>}<Link href="/local-notebook" style={{color:'#0694a7',fontWeight:'600',paddingVertical:6}}>Open saved offline work</Link></View>;
}
