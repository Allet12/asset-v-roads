import * as Print from 'expo-print';
import * as Location from 'expo-location';
import * as Picker from 'expo-image-picker';
import * as Documents from 'expo-document-picker';
import * as Crypto from 'expo-crypto';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import type { EvidenceFile, PositionObservation } from './workflows';

export const newSubmissionId = () => Crypto.randomUUID();
export function cleanupEvidenceSource(file: EvidenceFile) { if (file.sourceUri) removeTemporaryCopy(file.sourceUri); }
export async function captureGps(): Promise<PositionObservation> {
  if (!(await Location.hasServicesEnabledAsync())) throw new Error('Enable device Location Services and try again.');
  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') throw new Error('Location permission was denied. Allow access in device settings to capture a position.');
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const position = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest }),
      new Promise<never>((_resolve, reject) => { timer = setTimeout(() => reject(new Error('GPS timed out. Move to clearer sky and retry.')), 20000); }),
    ]);
    if (position.coords.accuracy == null) throw new Error('GPS accuracy was not supplied. Capture another reading.');
    return { latitude: position.coords.latitude, longitude: position.coords.longitude, accuracyM: position.coords.accuracy, capturedAt: new Date(position.timestamp).toISOString(), source: 'device-geolocation' };
  } finally { if (timer) clearTimeout(timer); }
}
function removeTemporaryCopy(uri: string) {
  try {
    const target = new URL(uri), root = new URL(Paths.cache.uri);
    const prefix = root.pathname.replace(/\/$/, '') + '/';
    if (target.protocol === 'file:' && target.host === root.host && target.pathname.startsWith(prefix)) new File(uri).delete();
  } catch { /* Never delete an original outside the application's cache. */ }
}
export async function pickEvidence(source: 'camera' | 'file'): Promise<EvidenceFile | null> {
  let uri: string, name: string, contentType: string;
  if (source === 'camera') {
    const permission = await Picker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error('Camera permission was denied. You can attach an original file instead.');
    const result = await Picker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1, base64: false });
    if (result.canceled || !result.assets?.[0]) return null;
    const item = result.assets[0];
    uri = item.uri; name = item.fileName || 'road-photo-' + Date.now() + '.jpg'; contentType = item.mimeType || 'image/jpeg';
  } else {
    const result = await Documents.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
    if (result.canceled || !result.assets?.[0]) return null;
    const item = result.assets[0];
    uri = item.uri; name = item.name; contentType = item.mimeType || 'application/octet-stream';
  }
  try {
    const file = new File(uri);
    if (!file.exists || file.size < 1 || file.size > 50 * 1024 * 1024) throw new Error('Choose a nonempty original file of at most 50 MB.');
    const bytes = await file.arrayBuffer();
    const digest = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes);
    const sha256 = Array.from(new Uint8Array(digest)).map(value => value.toString(16).padStart(2, '0')).join('');
    return { bytes, sha256, originalFilename: name, contentType, kind: contentType.startsWith('image/') ? 'photo' : 'document', sourceUri: uri };
  } catch { throw new Error('The original file could not be read. It has not been uploaded or deleted.'); }
}
export async function sharePdf(bytes: Uint8Array, filename: string) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('File sharing is unavailable on this device.');
  const file = new File(Paths.cache, filename.replace(/[^a-zA-Z0-9._-]/g, '_'));
  try {
    file.create({ overwrite: true }); file.write(bytes);
    await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Save or share Asset V evidence PDF' });
  } finally { removeTemporaryCopy(file.uri); }
}

export async function shareEmbeddedFile(base64: string, filename: string, mime: string) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('File sharing is unavailable on this device.');
  const file = new File(Paths.cache, Crypto.randomUUID() + '-' + filename.replace(/[^a-zA-Z0-9._-]/g, '_'));
  try {
    file.create({ overwrite: false }); file.write(base64, { encoding: 'base64' });
    await Sharing.shareAsync(file.uri, { mimeType: mime, dialogTitle: 'Save or share RRAMS export' });
  } finally { removeTemporaryCopy(file.uri); }
}
export async function printEmbeddedHtml(html: string) {
  await Print.printAsync({ html });
}

export async function shareTextFile(text: string, filename: string, mime: string) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('File sharing is unavailable on this device.');
  const file = new File(Paths.cache, Crypto.randomUUID() + '-' + filename.replace(/[^a-zA-Z0-9._-]/g, '_'));
  try { file.create(); file.write(text); await Sharing.shareAsync(file.uri, { mimeType: mime, dialogTitle: 'Save or share Asset V report' }); }
  finally { removeTemporaryCopy(file.uri); }
}

export async function shareOriginal(bytes:ArrayBuffer,sha256:string,filename:string,mime:string){
 const hash=await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256,bytes);
 const actual=Array.from(new Uint8Array(hash)).map(value=>value.toString(16).padStart(2,'0')).join('');
 if(actual!==sha256)throw new Error('Original evidence integrity verification failed. Nothing was shared.');
 if(!(await Sharing.isAvailableAsync()))throw new Error('File sharing is unavailable.');
 const file=new File(Paths.cache,Crypto.randomUUID()+'-'+filename.replace(/[^a-zA-Z0-9._-]/g,'_'));
 try{file.create();file.write(new Uint8Array(bytes));await Sharing.shareAsync(file.uri,{mimeType:mime,dialogTitle:'Inspect or save verified original evidence'});}finally{removeTemporaryCopy(file.uri);}
}
