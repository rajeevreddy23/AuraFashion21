/**
 * High-resolution export of a sketch view (PNG).
 * Web: serialise the on-screen SVG and rasterise it on a canvas. Native: react-native-svg toDataURL.
 * The same PNG is what we upload as the "sketch" for realistic garment generation.
 */
import { canDownload } from '@/services/paidGate';
import { Platform } from 'react-native';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { ART_H, ART_W } from './types';

const refs: Record<string, { svg?: any; domId?: string }> = {};
export const registerExport = (key: string, entry: { svg?: any; domId?: string }) => { refs[key] = entry; };

export async function exportPng(key: 'front' | 'back', scale = 3): Promise<string> {
  const w = ART_W * scale, h = ART_H * scale;
  const r = refs[key];
  if (Platform.OS === 'web') {
    const host = r?.domId ? document.getElementById(r.domId) : null;
    const svg = host?.querySelector('svg');
    if (!svg) throw new Error('Nothing to export');
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('width', String(w));
    clone.setAttribute('height', String(h));
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const xml = new XMLSerializer().serializeToString(clone);
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
    const img = new Image();
    await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error('Export failed')); img.src = url; });
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FBF9F6';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/png').split(',')[1];
  }
  if (!r?.svg?.toDataURL) throw new Error('Nothing to export');
  return new Promise((res) => r.svg.toDataURL((b64: string) => res(b64), { width: w, height: h }));
}

/** Save / share the PNG with the user (download on web, share sheet on phones). */
export async function downloadPng(base64: string, name: string) {
  if (!canDownload()) return;
  const safe = name.replace(/[^a-z0-9-_ ]/gi, '').trim().replace(/\s+/g, '-') || 'dressmate-design';
  if (Platform.OS === 'web') {
    const a = document.createElement('a');
    a.href = 'data:image/png;base64,' + base64;
    a.download = `${safe}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return;
  }
  const uri = `${FileSystem.cacheDirectory}${safe}.png`;
  await FileSystem.writeAsStringAsync(uri, base64, { encoding: FileSystem.EncodingType.Base64 });
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Save design' });
}

/** Download a generated image (signed link or data URI) to the user's device. */
export async function downloadUri(uri: string, name: string) {
  if (!canDownload()) return;
  if (uri.startsWith('data:image/png;base64,')) return downloadPng(uri.split(',')[1], name);
  const safe = name.replace(/[^a-z0-9-_ ]/gi, '').trim().replace(/\s+/g, '-') || 'dressmate-design';
  if (Platform.OS === 'web') {
    const blob = await (await fetch(uri)).blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${safe}.jpg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return;
  }
  const dest = `${FileSystem.cacheDirectory}${safe}.jpg`;
  if (uri.startsWith('data:')) await FileSystem.writeAsStringAsync(dest, uri.split(',')[1], { encoding: FileSystem.EncodingType.Base64 });
  else await FileSystem.downloadAsync(uri, dest);
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(dest, { dialogTitle: 'Save image' });
}
