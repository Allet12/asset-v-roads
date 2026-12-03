import {useEffect,useState} from 'react';
import {Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {styles} from './components';
import type {Field} from './assessment-fields';
export function Entry({field,value,onChange,disabled}:{field:Field;value:string;onChange:(value:string)=>void;disabled:boolean}){
 const [open,setOpen]=useState(false);useEffect(()=>{if(disabled)setOpen(false);},[disabled]);
 return <View style={{gap:6}}><Text style={styles.body}>{field.label}</Text>{field.options?<>
 <Pressable accessibilityLabel={field.label} accessibilityRole="button" accessibilityState={{expanded:open,disabled}} disabled={disabled} onPress={()=>setOpen(current=>!current)} style={[styles.input,{opacity:disabled ? 0.65 : 1,flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:12}]}><Text style={{color:'#163844',flex:1}}>{value?(field.optionLabels?.[value]||value):'Not recorded'}</Text><Text style={{color:'#008c8d'}}>▾</Text></Pressable>
 {open&&<ScrollView nestedScrollEnabled style={{maxHeight:240,borderWidth:1,borderColor:'#c3d9df',borderRadius:10,backgroundColor:'#fff'}}>{['',...field.options].map(option=><Pressable key={option} accessibilityRole="button" accessibilityLabel={field.optionLabels?.[option]||option||'Not recorded'} accessibilityState={{selected:option===value}} onPress={()=>{onChange(option);setOpen(false);}} style={{minHeight:44,padding:12,justifyContent:'center',backgroundColor:option===value?'#e4faf5':'#fff',borderBottomWidth:1,borderBottomColor:'#e8f1ee'}}><Text style={{color:'#10383e'}}>{field.optionLabels?.[option]||option||'Not recorded'}</Text></Pressable>)}</ScrollView>}
 </>:<TextInput accessibilityLabel={field.label} style={styles.input} value={value} editable={!disabled} onChangeText={onChange} maxLength={field.max||40} keyboardType={field.numeric?'decimal-pad':'default'}/>}</View>;
}
