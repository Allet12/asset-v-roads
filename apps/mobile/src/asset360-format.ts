import type { Asset360, AssetRecord, Road } from './api';

export function text(value: unknown, fallback = 'Not recorded'): string {
  return typeof value === 'string' && value.trim() ? value : typeof value === 'number' && Number.isFinite(value) ? String(value) : fallback;
}
export function money(value: unknown): string {
  if (value == null || value === '') return 'Not recorded';
  const number = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(number) ? new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR' }).format(number) : 'Not recorded';
}
export function date(value: unknown): string {
  if (typeof value !== 'string' || !value || Number.isNaN(Date.parse(value))) return 'Not recorded';
  return new Date(value).toLocaleDateString('en-ZA');
}
function number(value: unknown): number | null {
  if (value == null || value === '') return null;
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(n) ? n : null;
}
export function newest(records: AssetRecord[]): AssetRecord[] {
  return [...records].sort((a, b) => (Date.parse(text(b.captured_at, '')) || 0) - (Date.parse(text(a.captured_at, '')) || 0));
}
export function observedPosition(asset: Asset360) {
  for (const record of newest(asset.verifications)) {
    const latitude = number(record.latitude), longitude = number(record.longitude);
    if (latitude != null && longitude != null && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180) {
      const accuracy = number(record.accuracy_m);
      return { latitude, longitude, accuracy: accuracy != null && accuracy >= 0 ? accuracy : null, capturedAt: record.captured_at };
    }
  }
  return null;
}
export function identity(asset: Asset360, summary: Road | null) {
  const matched = summary?.id === asset.id && summary.revision === asset.revision ? summary : null;
  const classification = asset.asset_class_name || (matched?.asset_class_id === asset.asset_class_id ? matched?.asset_class_name : null);
  const department = asset.department_name || (matched?.department_id === asset.department_id ? matched?.department_name : null);
  const location = asset.current_location_name || (matched?.location_id === asset.location_id ? matched?.current_location_name : null);
  const municipality = text(asset.domain_metadata.municipality, '');
  const ward = text(asset.domain_metadata.ward, '');
  const area = [municipality, ward ? (/^ward\b/i.test(ward) ? ward : 'Ward ' + ward) : ''].filter(Boolean).join(' · ');
  return {
    classification: classification || (asset.asset_class_id ? 'Class name not loaded' : 'Unclassified'),
    department: department || (asset.department_id ? 'Department name not loaded' : 'Unassigned'),
    location: location || area || (asset.location_id ? 'Location name not loaded' : 'Unassigned'),
  };
}
