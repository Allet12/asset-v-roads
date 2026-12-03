export const RRAMS_CSV_COLUMNS:readonly string[];
export const NETWORK_DISPLAY_COLUMNS:readonly string[];
export function formatCsv(rows:unknown[][],options?:{spreadsheetSafe?:boolean}):string;
export function roadForRrams(asset:Record<string,unknown>):{row:Record<string,unknown>;issues:string[]};
export function networkDisplayRow(asset:Record<string,unknown>,check?:{row:Record<string,unknown>;issues:string[]}):unknown[];

export const INVENTORY_ROAD_COLUMNS:readonly string[];
export const INVENTORY_STRUCTURE_COLUMNS:readonly string[];
export function inventoryStructureRow(asset:Record<string,unknown>):unknown[];
export function buildInventoryRegisterFiles(assets:Record<string,unknown>[],options?:{exportedAt?:string}):{entries:{name:string;bytes:Uint8Array}[];manifest:Record<string,unknown>};
