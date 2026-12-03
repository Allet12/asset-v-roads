import {Text,View} from 'react-native';
import {NETWORK_PROGRESS_COLORS,NETWORK_SURFACE_COLORS} from './vendor/network-assessment-style.mjs';
import {ROAD_CONDITION_COLORS} from './vendor/unified-gis-core.mjs';
import type {MapPurpose} from './map-purpose';
function Keys({items}:{items:[string,string][]}){return <View style={{flexDirection:'row',flexWrap:'wrap',gap:10}}>{items.map(([label,color])=><View key={label} style={{flexDirection:'row',gap:5,alignItems:'center'}}><View style={{width:18,height:5,backgroundColor:color}}/><Text style={{fontSize:12,color:'#355866'}}>{label}</Text></View>)}</View>;}
export function NetworkMapLegend({purpose='progress'}:{purpose?:MapPurpose}={}){
 if(purpose==='condition')return <Keys items={Object.entries(ROAD_CONDITION_COLORS).filter(([name])=>name!=='not assessed').map(([label,color])=>[label==='unknown'?'Not recorded':label.charAt(0).toUpperCase()+label.slice(1),color])}/>;
 return <View style={{gap:8}}><Text style={{fontWeight:'700',fontSize:12}}>Road edges · assessment progress</Text><Keys items={[
 ['Green · assessed (saved)',NETWORK_PROGRESS_COLORS.assessed],['Yellow · needs assessment',NETWORK_PROGRESS_COLORS.not_assessed],['Grey · progress unavailable',NETWORK_PROGRESS_COLORS.unknown]]}/>
 <Text style={{fontWeight:'700',fontSize:12}}>My saved assessment trail · signed-in assessor</Text><Keys items={[[ 'Black thin line · sections you assessed','#111111']]}/>
 <Text style={{fontWeight:'700',fontSize:12}}>Road centre · surface classification</Text><Keys items={[
 ['Blue · block paved',NETWORK_SURFACE_COLORS.block],['Blood red · flex paved',NETWORK_SURFACE_COLORS.flex],['Grey · earth',NETWORK_SURFACE_COLORS.earth],['Orange · gravel',NETWORK_SURFACE_COLORS.gravel],['Light grey · other / unclassified (including concrete)',NETWORK_SURFACE_COLORS.other]]}/>
 <Text style={{fontSize:11,color:'#617b93',lineHeight:16}}>Surface colours are always shown in the centre, including on roads that have not been assessed. Green outer edges indicate any recorded field assessment, not engineering approval or proof of full-length coverage. Black appears only for your saved sections with usable start/end km and registered road chainage; location is approximately projected over the centreline. Your kilometre total sums each distinct assessed road's registered length across the entire network, regardless of saved chainage. Black map trails still require chainage to locate assessed sections; they do not define the kilometre total. Road counts apply only to loaded roads; the separate GIS map retains its existing condition layers.</Text>
 </View>;
}
