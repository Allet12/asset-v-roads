import type { ConfigContext, ExpoConfig } from 'expo/config';
export default ({config}:ConfigContext):ExpoConfig=>{
 const androidMapsKey=process.env.EXPO_PUBLIC_ANDROID_MAPS_API_KEY;
 const dsn=process.env.EXPO_PUBLIC_SENTRY_DSN?.trim();
 const environment=process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT||'preview';
 const plugins:NonNullable<ExpoConfig['plugins']>=[...(config.plugins||[]),'./plugins/with-workmanager-keep-rules'];
 if(dsn) plugins.push(['@sentry/react-native/expo',{
  organization:process.env.SENTRY_ORG,
  project:process.env.SENTRY_PROJECT,
  useNativeInit:true,
  options:{dsn,environment,sendDefaultPii:false,maxBreadcrumbs:0,tracesSampleRate:0,enableAutoSessionTracking:false},
 }]);
 return {...config,name:config.name||'Asset V Roads',slug:config.slug||'assetvroads',plugins,android:{...config.android,...(typeof androidMapsKey==='string'&&androidMapsKey.trim()?{config:{...config.android?.config,googleMaps:{apiKey:androidMapsKey.trim()}}}:{})}};
};
