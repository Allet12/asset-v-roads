import type { AuditPack } from '../workflows';
export type EvidencePdfOptions = { selectedAsset?: boolean; networkTotal?: number | null; chain?: Record<string, unknown> | null; entityName?: string };
export function buildGrantEvidencePdf(pack: AuditPack, options?: EvidencePdfOptions): Uint8Array;
export function downloadGrantEvidencePdf(pack: AuditPack, options?: EvidencePdfOptions): { filename: string; size: number };
