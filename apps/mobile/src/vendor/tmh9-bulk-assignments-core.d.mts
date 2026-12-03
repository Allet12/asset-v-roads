export const BULK_ASSIGN_LIMIT:number;
export function validRoadId(value:unknown):boolean;
export function chooseVisibleRoads(selected:Set<string>,ids:string[],cap?:number):{selected:Set<string>;ignored:number};
export type BulkResult={assigned:string[];skipped:string[];failed:{id:string;error:string}[];remaining:string[];total:number};
export function assignRoadsInBulk(options:{roadIds:string[];assigneeId:string;dueAt?:string|null;notes?:string;post:(path:string,payload:{assetId:string;assigneeId:string;dueAt:string|null;notes:string})=>Promise<unknown>;onProgress?:(value:{done:number;total:number;assigned:number;skipped:number;failed:number})=>void;isActive?:()=>boolean;concurrency?:number}):Promise<BulkResult>;
