import {Text,View} from 'react-native';
import {Entry} from './field-entry';
import {styles} from './components';
import {specialSurfaceItems,type SpecialResponses} from './special-surface';
const degrees={'0':'0 · Not present',NA:'Not applicable'};
const ratings={'1':'1 · Very good','2':'2 · Good','3':'3 · Fair','4':'4 · Poor','5':'5 · Very poor',NA:'Not present / N/A'};
export function SpecialSurfaceForm({subtype,details,responses,disabled,onDetails,onResponse}:{subtype:string;details:Record<string,string>;responses:SpecialResponses;disabled:boolean;onDetails:(key:string,value:string)=>void;onResponse:(code:string,key:string,value:string)=>void}){
 const items=specialSurfaceItems(subtype,details.concreteType||'Unknown');
 return <View style={{gap:16}}><Text style={styles.cardTitle}>{subtype==='Block pavement'?'TMH 9 Part D · Block pavement':'TMH 9 Part C · Concrete pavement'}</Text><Text>Record each applicable observation. Blank is unrecorded; select 0 only after checking that distress is absent. These observations do not calculate an approved VCI/VGI.</Text>
 {subtype==='Block pavement'?<>
 <Entry field={{key:'blockShapeCode',label:'Block shape / interlock',options:['S-A','S-B','S-C','Unknown'],optionLabels:{'S-A':'S-A · Interlock all sides','S-B':'S-B · Interlock some sides','S-C':'S-C · No interlock',Unknown:'Not determined'}}} value={details.blockShapeCode||''} disabled={disabled} onChange={value=>onDetails('blockShapeCode',value)}/>
 <Entry field={{key:'blockLayPattern',label:'Block laying pattern',options:['HB','SB','BW','OT','Unknown'],optionLabels:{HB:'Herringbone',SB:'Stretcher bond',BW:'Basket weave',OT:'Other',Unknown:'Not determined'}}} value={details.blockLayPattern||''} disabled={disabled} onChange={value=>onDetails('blockLayPattern',value)}/>
 <Entry field={{key:'blockThicknessMm',label:'Block thickness (mm, if measured or estimated)',numeric:true}} value={details.blockThicknessMm||''} disabled={disabled} onChange={value=>onDetails('blockThicknessMm',value)}/>
 <Entry field={{key:'blockChamfer',label:'Block chamfer',options:['45','R','90','Unknown'],optionLabels:{'45':'45° chamfer',R:'Rounded','90':'None / 90°',Unknown:'Not determined'}}} value={details.blockChamfer||''} disabled={disabled} onChange={value=>onDetails('blockChamfer',value)}/>
 </>:<Entry field={{key:'concreteType',label:'Concrete construction type',options:['Unknown','JCP','JCD','CRC','UTCRC'],optionLabels:{Unknown:'Not determined · Show all possibilities',JCP:'Jointed concrete plain (JCP)',JCD:'Jointed concrete dowelled (JCD)',CRC:'Continuously reinforced (CRC)',UTCRC:'Ultra-thin reinforced (UTCRC)'}}} value={details.concreteType||'Unknown'} disabled={disabled} onChange={value=>onDetails('concreteType',value||'Unknown')}/>}
 {[...new Set(items.map(item=>item[2]))].map(group=><View key={group} style={{gap:14}}><Text style={styles.cardTitle}>{group} observations</Text>{items.filter(item=>item[2]===group).map(([code,label,,kind])=><View key={code} style={{gap:8,padding:14,borderWidth:1,borderColor:'#dce8e9',borderRadius:10}}><Text style={styles.cardTitle}>{label}</Text>
 {kind==='rating'?<Entry field={{key:code,label:label+' · rating',options:['1','2','3','4','5','NA'],optionLabels:ratings}} value={responses[code]?.rating||''} disabled={disabled} onChange={value=>onResponse(code,'rating',value)}/>:<>
 <Entry field={{key:code+'_degree',label:label+' · degree',options:['0','1','2','3','4','5','NA'],optionLabels:degrees}} value={responses[code]?.degree||''} disabled={disabled} onChange={value=>onResponse(code,'degree',value)}/>
 <Entry field={{key:code+'_extent',label:label+' · extent',options:['0','1','2','3','4','5'],optionLabels:{'0':'0 · Not present'}}} value={responses[code]?.extent||''} disabled={disabled||!responses[code]?.degree||['0','NA'].includes(responses[code]?.degree)} onChange={value=>onResponse(code,'extent',value)}/>
 </>}
 </View>)}</View>)}
 </View>;
}
