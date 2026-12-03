export const ROAD_SURFACE_SUBTYPES:Readonly<Record<string,readonly string[]>>;
export const EARTH_NOT_APPLICABLE_RATINGS:readonly string[];
export const EARTH_NOT_APPLICABLE_ATTRIBUTES:readonly string[];
export function isRoadSurfaceSubtype(surface:string,subtype:unknown):boolean;
export function assessmentCataloguePolicy(surface:string,subtype?:unknown):'unavailable'|'notes-only'|'earth'|'standard';
export function indexTypeForRoadSurface(surface:string,subtype?:unknown):string;
