import {useEffect,useRef,useState} from 'react';
import {loadGoogleMaps,type GoogleMap,type GoogleMapsSdk,type GoogleShape} from './google-maps-loader';
import {validBounds,type Bounds,type SpatialCluster} from './spatial-api';
import type {RecordData} from './workspace-api';
import {moveMapBounds,sameMapBounds,type drawableRoads} from './network-map-model';
type Props={browserKey:string;bounds:Bounds;lines:ReturnType<typeof drawableRoads>['lines'];clusters:SpatialCluster[];satellite:boolean;onBounds:(bounds:Bounds)=>void;onSelect:(feature:RecordData)=>void;onReady:(ready:boolean,failed?:boolean)=>void};
export function GoogleMapCanvas(props:Props){
 const element=useRef<HTMLDivElement>(null),latest=useRef(props);latest.current=props;
 const [instance,setInstance]=useState<{map:GoogleMap;sdk:GoogleMapsSdk}>();
 useEffect(()=>{
  let alive=true;let listener:{remove:()=>void}|undefined;
  const failed=()=>{if(alive)latest.current.onReady(false,true);};
  window.addEventListener('assetv-google-auth-failure',failed);
  void loadGoogleMaps(props.browserKey).then(sdk=>{
   if(!alive||!element.current)return;
   const map=new sdk.Map(element.current,{mapTypeId:'roadmap',renderingType:'VECTOR',headingInteractionEnabled:true,tiltInteractionEnabled:true,rotateControl:true,fullscreenControl:true,zoomControl:true,mapTypeControl:false,streetViewControl:false,clickableIcons:false,gestureHandling:'cooperative'});
   map.fitBounds(latest.current.bounds,0);
   listener=map.addListener('idle',()=>{const bounds=map.getBounds()?.toJSON();if(bounds&&validBounds(bounds))latest.current.onBounds(bounds);else map.fitBounds(latest.current.bounds,0);});
   setInstance({map,sdk});latest.current.onReady(true);
  }).catch(failed);
  return ()=>{alive=false;listener?.remove();window.removeEventListener('assetv-google-auth-failure',failed);};
 },[props.browserKey]);
 useEffect(()=>{if(instance){const current=instance.map.getBounds()?.toJSON();if(!current||!sameMapBounds(current,props.bounds))instance.map.fitBounds(props.bounds,0);}},[instance,props.bounds]);
 useEffect(()=>{instance?.map.setMapTypeId(props.satellite?'satellite':'roadmap');},[instance,props.satellite]);
 useEffect(()=>{
  if(!instance)return;
  const {map,sdk}=instance,shapes:GoogleShape[]=[],listeners:{remove:()=>void}[]=[];
  for(const line of props.lines){
   const path=line.coordinates.map(p=>({lat:p.latitude,lng:p.longitude}));
   const strokes=line.feature.boundary?[[line.style.inner,2] as const]:[[line.style.outer,9] as const,[line.style.inner,4] as const];
   for(const [color,width] of strokes){const shape=new sdk.Polyline({map,path,strokeColor:color,strokeWeight:width,strokeOpacity:1,clickable:!line.feature.boundary,zIndex:line.feature.boundary?1:width===4?3:2});shapes.push(shape);listeners.push(shape.addListener('click',()=>latest.current.onSelect(line.feature)));}
  }
  for(const cluster of props.clusters){
   const marker=new sdk.Marker({map,position:{lat:cluster.lat,lng:cluster.lng},label:String(cluster.count),title:cluster.count+' road records in this area'});shapes.push(marker);
   listeners.push(marker.addListener('click',()=>{const current=latest.current.bounds,x=(cluster.lng-(current.east+current.west)/2)/(current.east-current.west),y=(cluster.lat-(current.north+current.south)/2)/(current.north-current.south);latest.current.onBounds(moveMapBounds(current,x,y,0.25));}));
  }
  return ()=>{listeners.forEach(listener=>listener.remove());shapes.forEach(shape=>shape.setMap(null));};
 },[instance,props.lines,props.clusters]);
 return <div ref={element} data-testid="google-network-map" aria-label="Interactive street and satellite map" style={{position:'absolute',inset:0,width:'100%',height:'100%'}}/>;
}
