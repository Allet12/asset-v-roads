export const ROAD_CONDITION_COLORS:Readonly<Record<string,string>>;
export function normalize(raw:unknown):{condition:string;[key:string]:unknown};
export function conditionColor(asset:{condition?:unknown}):string;
