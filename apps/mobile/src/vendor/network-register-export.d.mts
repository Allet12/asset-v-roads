export const RRAMS_CSV_COLUMNS:readonly string[];
export const NETWORK_DISPLAY_COLUMNS:readonly string[];
export function formatCsv(rows:unknown[][],options?:{spreadsheetSafe?:boolean}):string;
export function roadForRrams(asset:Record<string,unknown>):{row:Record<string,unknown>;issues:string[]};
export function networkDisplayRow(asset:Record<string,unknown>,check?:{row:Record<string,unknown>;issues:string[]}):unknown[];
