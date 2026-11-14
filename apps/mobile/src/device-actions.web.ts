import * as Location from 'expo-location';
import * as Picker from 'expo-image-picker';
import * as Documents from 'expo-document-picker';
import * as Crypto from 'expo-crypto';
import type { EvidenceFile, PositionObservation } from './workflows';
export const newSubmissionId = () => Crypto.randomUUID();
export function cleanupEvidenceSource(_file: EvidenceFile) { /* Browser originals remain under the user's control. */ }
export async function captureGps(): Promise<PositionObservation> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') throw new Error('Allow location access to capture GPS.');
  const reading = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest });
  if (reading.coords.accuracy == null) throw new Error('GPS accuracy is unavailable.');
  return { latitude: reading.coords.latitude, longitude: reading.coords.longitude, accuracyM: reading.coords.accuracy, capturedAt: new Date(reading.timestamp).toISOString(), source: 'device-geolocation' };
}
export async function pickEvidence(source: 'camera' | 'file'): Promise<EvidenceFile | null> {
  let file: File | undefined, name: string | undefined, contentType: string | undefined;
  if (source === 'camera') {
    const result = await Picker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1, base64: false });
    if (result.canceled) return null;
    file = result.assets[0]?.file; name = result.assets[0]?.fileName || undefined; contentType = result.assets[0]?.mimeType || undefined;
  } else {
    const result = await Documents.getDocumentAsync({ type: '*/*', multiple: false });
    if (result.canceled) return null;
    file = result.assets[0]?.file; name = result.assets[0]?.name; contentType = result.assets[0]?.mimeType;
  }
  if (!file || file.size < 1 || file.size > 50 * 1024 * 1024) throw new Error('Choose a nonempty original file of at most 50 MB.');
  const bytes = await file.arrayBuffer(), digest = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes);
  return { bytes, sha256: Array.from(new Uint8Array(digest)).map(value => value.toString(16).padStart(2, '0')).join(''), originalFilename: name || file.name, contentType: contentType || file.type || 'application/octet-stream', kind: file.type.startsWith('image/') ? 'photo' : 'document' };
}
export async function sharePdf(bytes: Uint8Array, filename: string) {
  const copy = new Uint8Array(bytes.byteLength); copy.set(bytes);
  const url = URL.createObjectURL(new Blob([copy.buffer], { type: 'application/pdf' }));
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename;
  document.body.append(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function shareTextFile(text: string, filename: string, mime: string) {
 const url = URL.createObjectURL(new Blob([text], {type:mime}));
 const anchor=document.createElement('a');anchor.href=url;anchor.download=filename;document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export async function shareOriginal(bytes:ArrayBuffer,sha256:string,filename:string,mime:string){
 const hash=await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256,bytes);const actual=Array.from(new Uint8Array(hash)).map(value=>value.toString(16).padStart(2,'0')).join('');
 if(actual!==sha256)throw new Error('Original evidence integrity verification failed.');
 const url=URL.createObjectURL(new Blob([bytes],{type:mime}));const anchor=document.createElement('a');anchor.href=url;anchor.download=filename;document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
