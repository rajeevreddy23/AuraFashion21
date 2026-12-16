/**
 * Save a generated file: a download in the browser, the share sheet on phones (Save to Files, Drive, mail…).
 */
import { Platform } from 'react-native';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { toBase64 } from './export/bytes';
import { canDownload, isImageMime } from '@/services/paidGate';
export { toBase64, utf8, zipFiles } from './export/bytes';

export function safeName(name: string) {
  return name.replace(/[^a-z0-9-_ ]/gi, '').trim().replace(/\s+/g, '-') || 'dressmate-design';
}

/** data is text, raw bytes, or { base64 } (already encoded, e.g. a PNG from a canvas) */
export async function saveFile(fileName: string, data: string | Uint8Array | { base64: string }, mime: string) {
  if (isImageMime(mime) && !canDownload()) return;
  if (Platform.OS === 'web') {
    let blob: Blob;
    if (typeof data === 'string') blob = new Blob([data], { type: mime });
    else if (data instanceof Uint8Array) blob = new Blob([data as BlobPart], { type: mime });
    else blob = await (await fetch(`data:${mime};base64,${data.base64}`)).blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return;
  }
  const uri = `${FileSystem.cacheDirectory}${fileName}`;
  if (typeof data === 'string') await FileSystem.writeAsStringAsync(uri, data, { encoding: FileSystem.EncodingType.UTF8 });
  else await FileSystem.writeAsStringAsync(uri, data instanceof Uint8Array ? toBase64(data) : data.base64, { encoding: FileSystem.EncodingType.Base64 });
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: mime, dialogTitle: `Save ${fileName}` });
  else throw new Error('Sharing is not available on this device');
}
