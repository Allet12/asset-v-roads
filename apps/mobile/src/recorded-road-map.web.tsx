import {useEffect,useMemo,useRef,useState} from 'react';
import {Text,View} from 'react-native';
import {Action,styles} from './components';
import {geometryPreview,mapScene,type RoadMapProps} from './map-geometry';
import {mapsWebConfig} from './config';
import {GoogleMapCanvas} from './google-map-canvas.web';
import {drawableRoads,sameMapBounds} from './network-map-model';
import type {Bounds} from './spatial-api';

export default function RecordedRoadMap(props:RoadMapProps){
 const scene=useMemo(()=>mapScene(props.geometry,props.gps),[props.geometry,props.gps]);
 const region=scene.region;
 const initial=useMemo<Bounds|null>(()=>region?{west:region.longitude-region.longitudeDelta/2,east:region.longitude+region.longitudeDelta/2,south:region.latitude-region.latitudeDelta/2,north:region.latitude+region.latitudeDelta/2}:null,[region]);
 const [bounds,setBounds]=useState(initial),[ready,setReady]=useState(false),[failed,setFailed]=useState(false),[satellite,setSatellite]=useState(false);
 const [online,setOnline]=useState(()=>typeof navigator==='undefined'||navigator.onLine);
 useEffect(()=>{setBounds(initial);},[initial]);
 useEffect(()=>{const change=()=>setOnline(navigator.onLine);window.addEventListener('online',change);window.addEventListener('offline',change);return ()=>{window.removeEventListener('online',change);window.removeEventListener('offline',change);};},[]);
 const lines=useMemo(()=>drawableRoads([{id:'selected-road',name:props.title,domain_metadata:{geometry:props.geometry}}]).lines.map(line=>({...line,style:{...line.style,outer:'#ffffff',inner:'#009b9b'}})),[props.geometry,props.title]);
 if(!online||!mapsWebConfig.browserKey||failed||!bounds||!lines.length)return <GeometryOnly {...props}/>;
 return <View style={{gap:12}}><View style={{height:360,position:'relative',borderRadius:12,overflow:'hidden'}}><GoogleMapCanvas browserKey={mapsWebConfig.browserKey} bounds={bounds} lines={lines} clusters={[]} satellite={satellite} onBounds={value=>setBounds(current=>current&&sameMapBounds(current,value)?current:value)} onSelect={()=>{}} onReady={(value,error)=>{setReady(value);if(error)setFailed(true);}}/>{!ready&&<Text>Loading road map...</Text>}</View><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><Action variant="secondary" label={satellite?'Street map':'Satellite'} onPress={()=>setSatellite(value=>!value)}/><Action variant="secondary" label="Fit road" onPress={()=>setBounds(initial)}/></View><Text>Turquoise: recorded road centreline. Recorded field GPS remains separate from the road geometry.</Text>{props.gps&&<GeometryOnly {...props}/>}</View>;
}

function GeometryOnly({geometry,gps,title}:RoadMapProps){
 const scene=useMemo(()=>mapScene(geometry,gps),[geometry,gps]);
 const preview=useMemo(()=>geometryPreview(scene.lines,scene.gps),[scene]);
 const [zoom,setZoom]=useState(1),[centre,setCentre]=useState({x:400,y:160});
 const drag=useRef<{x:number;y:number;centre:{x:number;y:number}}|null>(null);
 useEffect(()=>{setZoom(1);setCentre({x:400,y:160});},[geometry,title]);
 const width=800/zoom,height=320/zoom;
 const move=(dx:number,dy:number)=>setCentre(current=>({x:Math.max(-4000,Math.min(4800,current.x+dx*width)),y:Math.max(-2000,Math.min(2320,current.y+dy*height))}));
 if(!scene.region)return <Text style={styles.body}>{scene.gpsOmitted?'Recorded GPS is outside the supported South African map area.':scene.invalid?'Recorded geometry cannot be displayed.':'No recorded road centreline or field GPS is linked to this record.'}</Text>;
 return <View style={{gap:12}}>
 <svg data-testid="recorded-road-geometry" viewBox={`${centre.x-width/2} ${centre.y-height/2} ${width} ${height}`} width="100%" height={320} role="group" aria-label={title+' recorded geometry. Arrow keys pan; plus and minus zoom.'} tabIndex={0} style={{background:'#edf5f1',borderRadius:12,touchAction:'pan-y',cursor:'grab'}}
 onPointerDown={event=>{if(event.button===0){drag.current={x:event.clientX,y:event.clientY,centre};event.currentTarget.setPointerCapture(event.pointerId);}}}
 onPointerMove={event=>{const start=drag.current;if(!start)return;const rect=event.currentTarget.getBoundingClientRect();const scale=Math.min(rect.width/width,rect.height/height);setCentre({x:Math.max(-4000,Math.min(4800,start.centre.x-(event.clientX-start.x)/scale)),y:Math.max(-2000,Math.min(2320,start.centre.y-(event.clientY-start.y)/scale))});}}
 onPointerUp={event=>{drag.current=null;if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);}}
 onPointerCancel={()=>{drag.current=null;}}
 onKeyDown={event=>{const keys:Record<string,()=>void>={ArrowLeft:()=>move(-.25,0),ArrowRight:()=>move(.25,0),ArrowUp:()=>move(0,-.25),ArrowDown:()=>move(0,.25),'+':()=>setZoom(value=>Math.min(16,value*1.5)),'=':()=>setZoom(value=>Math.min(16,value*1.5)),'-':()=>setZoom(value=>Math.max(.25,value/1.5))};if(keys[event.key]){event.preventDefault();keys[event.key]();}}}>
 <title>{title} recorded geometry</title>
 {preview.paths.map((points,index)=><polyline key={'outer'+index} points={points} fill="none" stroke="white" strokeWidth={9/zoom} strokeLinejoin="round" strokeLinecap="round"/>)}
 {preview.paths.map((points,index)=><polyline key={index} points={points} fill="none" stroke="#009b9b" strokeWidth={5/zoom} strokeLinejoin="round" strokeLinecap="round"/>)}
 {preview.gps&&<circle cx={preview.gps.x} cy={preview.gps.y} r={7/zoom} fill="#2563eb" stroke="white" strokeWidth={2/zoom}/>}
 </svg>
 <Text style={styles.body}>Recorded geometry view. Turquoise is the road centreline; blue is the observed field GPS. No street or satellite imagery is shown here. This view does not establish survey accuracy.</Text>
 {scene.invalid&&<Text style={styles.error}>Some geometry is invalid or exceeds display limits and is not shown.</Text>}
 <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><Action variant="secondary" label="Zoom in" onPress={()=>setZoom(value=>Math.min(16,value*1.5))}/><Action variant="secondary" label="Zoom out" onPress={()=>setZoom(value=>Math.max(.25,value/1.5))}/><Action variant="secondary" label="Fit geometry" onPress={()=>{setZoom(1);setCentre({x:400,y:160});}}/>
 {[["West",-.25,0],["East",.25,0],["North",0,-.25],["South",0,.25]].map(([label,x,y])=><Action key={String(label)} variant="secondary" label={String(label)} onPress={()=>move(Number(x),Number(y))}/>)}</View>
 </View>;
}
