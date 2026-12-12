/**
 * Turning a heritage image or a photo from the gallery into a Tile (Expo-specific part).
 * The picture is shrunk by expo-image-manipulator, then cropped / re-encoded by tiles.ts.
 */
import { Image } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { HeritageItem } from '@/data/heritage';
import { b64ToBytes, buildTileFromJpeg, Tile } from './tiles';

const MAX_BYTES = 10 * 1024 * 1024;
const WORK_WIDTH = 512; // big enough to keep a thin border strip crisp, small enough to decode instantly

/** Any image uri → JPEG bytes ≤ 512 px wide (also converts PNG / WEBP / HEIC to JPEG). */
export async function jpegBytes(uri: string): Promise<Uint8Array> {
  try {
    const ctx = ImageManipulator.manipulate(uri);
    ctx.resize({ width: WORK_WIDTH });
    const img = await ctx.renderAsync();
    const out = await img.saveAsync({ compress: 0.85, format: SaveFormat.JPEG, base64: true });
    if (out.base64) return b64ToBytes(out.base64);
  } catch {
    // fall through: e.g. a dev-server http uri the manipulator cannot open
  }
  const res = await fetch(uri);
  if (!res.ok) throw new Error('Could not read this design');
  return new Uint8Array(await res.arrayBuffer());
}

const cache = new Map<string, Tile>();

/** Heritage library image → tile (cached per image). */
export async function tileFromHeritage(item: HeritageItem): Promise<Tile> {
  const hit = cache.get(item.id);
  if (hit) return hit;
  const src = Image.resolveAssetSource(item.image);
  if (!src?.uri) throw new Error('Could not open this design');
  const tile = buildTileFromJpeg(await jpegBytes(src.uri), item.title || 'Heritage design');
  cache.set(item.id, tile);
  return tile;
}

/** Let the user choose their own design picture from the gallery. Throws a user-safe Error. */
export async function pickUploadTile(): Promise<Tile | undefined> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9, allowsEditing: false, exif: false });
  if (r.canceled || !r.assets[0]) return;
  const a = r.assets[0];
  if (a.fileSize && a.fileSize > MAX_BYTES) throw new Error('Image must be under 10 MB');
  try {
    return buildTileFromJpeg(await jpegBytes(a.uri), (a.fileName ?? 'My design').replace(/\.[a-z0-9]+$/i, ''));
  } catch {
    throw new Error('Could not read this image — try a JPG or PNG');
  }
}

/** Any image (file, http or data: URI — e.g. an AI fabric print) → tile, for use as a repeat motif. */
export async function tileFromImageUri(uri: string, name: string): Promise<Tile> {
  try {
    return buildTileFromJpeg(await jpegBytes(uri), name);
  } catch {
    throw new Error('Could not use this image as a print');
  }
}
