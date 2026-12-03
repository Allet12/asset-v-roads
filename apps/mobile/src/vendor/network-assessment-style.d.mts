export const NETWORK_PROGRESS_COLORS:Readonly<Record<string,string>>;
export const NETWORK_SURFACE_COLORS:Readonly<Record<string,string>>;
export function assessmentProgress(road:unknown):'assessed'|'not_assessed'|'unknown';
export function networkSurface(road:unknown):string;
export function networkRoadStyle(road:unknown):{progress:string;material:string;outer:string;inner:string};
export function networkSubtypeKey(road:unknown):string;
export function matchesNetworkSurfaceFilter(road:unknown,surfaceFilter?:string,subtypeFilter?:string):boolean;
