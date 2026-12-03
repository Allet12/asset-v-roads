import type {Bounds} from './spatial-api';
export type GoogleListener={remove:()=>void};
export type GoogleMap={getBounds:()=>{toJSON:()=>Bounds}|undefined;fitBounds:(bounds:Bounds,padding?:number)=>void;setMapTypeId:(type:string)=>void;setHeading:(heading:number)=>void;setTilt:(tilt:number)=>void;addListener:(name:string,callback:()=>void)=>GoogleListener};
export type GoogleShape={setMap:(map:GoogleMap|null)=>void;addListener:(name:string,callback:()=>void)=>GoogleListener};
export type GoogleMapsSdk={Map:new(element:HTMLElement,options:Record<string,unknown>)=>GoogleMap;Polyline:new(options:Record<string,unknown>)=>GoogleShape;Marker:new(options:Record<string,unknown>)=>GoogleShape};
type MapsWindow=Window&{google?:{maps?:GoogleMapsSdk};gm_authFailure?:()=>void};
let pending:Promise<GoogleMapsSdk>|undefined;
export function loadGoogleMaps(browserKey:string):Promise<GoogleMapsSdk>{
 if(typeof window==='undefined'||typeof document==='undefined'||!browserKey.trim()||browserKey.length>180)return Promise.reject(Error('GOOGLE_MAPS_NOT_CONFIGURED'));
 const host=window as MapsWindow;
 if(host.google?.maps?.Map)return Promise.resolve(host.google.maps);
 if(pending)return pending;
 const work=new Promise<GoogleMapsSdk>((resolve,reject)=>{
  const callback='assetvMapsReady'+Math.random().toString(36).slice(2),script=document.createElement('script');
  const globals=window as unknown as Record<string,unknown>;
  let finished=false;
  const finish=(error?:Error)=>{
   if(finished)return;finished=true;clearTimeout(timer);delete globals[callback];
   if(error){script.remove();reject(error);}else if(host.google?.maps?.Map)resolve(host.google.maps);else reject(Error('GOOGLE_MAPS_UNAVAILABLE'));
  };
  const timer=setTimeout(()=>finish(Error('GOOGLE_MAPS_TIMEOUT')),18000);
  globals[callback]=()=>finish();
  const previousAuthFailure=host.gm_authFailure;
  host.gm_authFailure=()=>{try{previousAuthFailure?.();}finally{window.dispatchEvent(new Event('assetv-google-auth-failure'));finish(Error('GOOGLE_MAPS_UNAVAILABLE'));}};
  const url=new URL('https://maps.googleapis.com/maps/api/js');
  url.searchParams.set('key',browserKey.trim());url.searchParams.set('v','weekly');url.searchParams.set('loading','async');url.searchParams.set('callback',callback);
  script.async=true;script.src=url.toString();script.onerror=()=>finish(Error('GOOGLE_MAPS_UNAVAILABLE'));document.head.appendChild(script);
 });
 pending=work.catch(error=>{pending=undefined;throw error;});return pending;
}
