type Row=Record<string,unknown>;
export function groupAsset360Records<T extends Row>(assetId:string,captures:T[],reviews?:Row[]):{assessments:(T&{review:Row|null})[];signs:T[];structureInspections:T[];decisions:Row[];latestDecision:Row|null;latestOfficial:Row|null};
export function filterLinkedStructures<T extends Row>(assetId:string,roadTag:string,items:T[]):T[];
export function groupStructureInspections(captures:Row[]):{id:string;date:string;inspector:string;items:{item:string;degree:unknown;extent:unknown;urgency:unknown;assessmentState:string;comment:string;sourceCapture:Row}[];status:string}[];
