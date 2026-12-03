type Row=Record<string,unknown>;
export function asset360TrafficObservations(assetId:string,options:{cdmItem?:Row|null;captures?:Row[]}):{type:string;date:string;hours:number|null;direction:string;method:string;station:string;source:string;status?:string;total:number|null;classes:{key:string;label:string;amount:number}[];issues:string[]}[];
