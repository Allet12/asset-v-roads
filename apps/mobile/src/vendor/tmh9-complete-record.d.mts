export type FieldValueRow={key:string;label:string;value:string|number;group?:string};
export const ROAD_CONTEXT_LABELS:readonly (readonly [string,string])[];
export const ROAD_CONTEXT_KEYS:readonly string[];
export function validateRoadContext(raw:unknown):string[];
export function currentRoadContext(asset:unknown):Record<string,unknown>;
export function readOnlyRoadReference(asset:unknown,payload?:Record<string,unknown>):{source:string;rows:FieldValueRow[]};
export function tmh9FieldValueRows(payload:Record<string,unknown>):FieldValueRow[];
export function photoReferenceRows(record:unknown):FieldValueRow[];
