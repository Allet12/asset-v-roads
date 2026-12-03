export const MUNICIPAL_IMPORT_HEADER:string;
export const MUNICIPAL_IMPORT_FIELDS:readonly (readonly [string,string,boolean])[];
export const MUNICIPAL_IMPORT_MAX_ROWS:number;
export const MUNICIPAL_IMPORT_CHUNK:number;
export function parseMunicipalCsv(text:string,options?:{maxRows?:number}):{headers:string[];rows:{rowNo:number;values:string[]}[]};
export function proposeMunicipalMapping(headers:string[]):Record<string,string>;
