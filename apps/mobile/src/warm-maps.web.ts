import {mapsWebConfig} from './config';
import {loadGoogleMaps} from './google-maps-loader';
export function warmMapSdk(){if(mapsWebConfig.browserKey&&typeof navigator!=='undefined'&&navigator.onLine)void loadGoogleMaps(mapsWebConfig.browserKey).catch(()=>{});}
