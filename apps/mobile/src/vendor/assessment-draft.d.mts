export type CatalogueItem = {code:string; name:string; description:string; kind:'de'|'rating'; group:string};
export type CatalogueChoice = {column:string; label:string; options:{value:string;label:string}[]};
export function descriptor(surface:string):{items:CatalogueItem[];choices:CatalogueChoice[]};
export function buildRoadDraft(input:{surface:string;surfaceSubtype?:string|null;roadContext?:Record<string,unknown>;observedAt:string;startKm:string;endKm:string;notes:string;observations:Record<string,Record<string,string>>;attributes:Record<string,string>}):Record<string,unknown>;
