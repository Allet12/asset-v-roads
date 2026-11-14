import type { ConfigContext, ExpoConfig } from 'expo/config';
export default ({config}:ConfigContext):ExpoConfig=>{
 const androidMapsKey=process.env.EXPO_PUBLIC_ANDROID_MAPS_API_KEY;
 return {...config,name:config.name||'Asset V Roads',slug:config.slug||'assetvroads',android:{...config.android,...(typeof androidMapsKey==='string'&&androidMapsKey.trim()?{config:{...config.android?.config,googleMaps:{apiKey:androidMapsKey.trim()}}}:{})}};
};
