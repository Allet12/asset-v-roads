import { useEffect, useState } from 'react';
import { Alert, type AlertButton, type AlertOptions, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { websiteTheme as t } from './website-theme';
type Dialog={title:string;message?:string;buttons:AlertButton[];options?:AlertOptions};
const queue:Dialog[]=[];const listeners=new Set<()=>void>();
const notify=()=>listeners.forEach(fn=>fn());
export const AppAlert={alert(title:string,message?:string,buttons?:AlertButton[],options?:AlertOptions){
  if(Platform.OS!=='web'){Alert.alert(title,message,buttons,options);return;}
  queue.push({title,message,buttons:buttons?.length?buttons:[{text:'OK'}],options});notify();
}};
// react-native-web's Alert is empty. A real modal keeps confirmations usable,
// including dialogs with more than two choices, without bypassing consent.
export function AppAlertHost(){
  const [,update]=useState(0);const [busy,setBusy]=useState(false);
  useEffect(()=>{const listener=()=>update(n=>n+1);listeners.add(listener);return()=>{listeners.delete(listener);};},[]);
  if(Platform.OS!=='web'||!queue.length)return null;
  const dialog=queue[0];
  const close=()=>{queue.shift();notify();};
  return <Modal transparent visible animationType="fade" onRequestClose={()=>{if(dialog.options?.cancelable){close();dialog.options.onDismiss?.();}}}>
    <View style={s.backdrop}><View accessibilityViewIsModal accessibilityRole="alert" style={s.dialog}>
      <Text accessibilityRole="header" style={s.title}>{dialog.title}</Text>
      {!!dialog.message&&<Text style={s.message}>{dialog.message}</Text>}
      <View style={s.actions}>{dialog.buttons.map((button,index)=><Pressable key={index} disabled={busy} accessibilityRole="button" onPress={()=>{if(busy)return;setBusy(true);close();try{button.onPress?.();}finally{setBusy(false);}}} style={[s.button,button.style==='cancel'&&s.cancel,button.style==='destructive'&&s.destructive]}><Text style={[s.buttonText,button.style==='cancel'&&s.cancelText]}>{button.text||'OK'}</Text></Pressable>)}</View>
    </View></View>
  </Modal>;
}
const s=StyleSheet.create({backdrop:{flex:1,backgroundColor:'#091e3188',alignItems:'center',justifyContent:'center',padding:20},dialog:{width:'100%',maxWidth:480,backgroundColor:'#fff',borderRadius:16,padding:24,gap:16,borderWidth:1,borderColor:t.line},title:{fontSize:20,fontWeight:'700',color:t.ink},message:{fontSize:15,lineHeight:24,color:t.muted},actions:{flexDirection:'row',flexWrap:'wrap',justifyContent:'flex-end',gap:10},button:{minHeight:44,borderRadius:8,paddingVertical:12,paddingHorizontal:18,backgroundColor:'#0694a7',justifyContent:'center'},buttonText:{color:'#fff',fontSize:14,fontWeight:'700'},cancel:{backgroundColor:'#eef9fa',borderWidth:1,borderColor:t.line},cancelText:{color:t.ink},destructive:{backgroundColor:'#a3323b'}});
