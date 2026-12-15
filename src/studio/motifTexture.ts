/**
 * 3D fabric textures for the garment parts. Kept apart from motifs.ts so that pages which only
 * draw motifs in 2D don't have to download the 3D engine.
 */
import * as THREE from 'three';
import type { Design } from './model';
import { decodeTile, sampleTile, tileDims, type Tile } from './tiles';
import { ZONES, TECHNIQUES, MOTIF_LIBRARY, motifRadius, motifInside, zoneSizeCm, type MotifPlacement, type MotifShape } from './motifs';

/* ---------------------------------------------------------------- 3D textures */
type Part = 'skirt' | 'blouse' | 'sleeve' | 'dupatta';
const cache = new Map<string, THREE.DataTexture>();

/**
 * Build the fabric texture (base colour, kali shading, zari border, embellishment, motifs)
 * for one garment part. u = around / across, v = top → bottom. Works on web and native (no canvas).
 */
export function partTexture(d: Design, part: Part): THREE.DataTexture {
  const fab = part === 'skirt' ? d.fabrics.skirt : part === 'dupatta' ? d.fabrics.dupatta : d.fabrics.blouse;
  const motifs = (d.motifs ?? []).filter((m) => ZONES.find((z) => z.zone === m.zone)!.part === part);
  // print placement (Colorways → Print placement): scale, rotate and move all-over repeats on this part
  const pp = d.printPlace?.[part === 'sleeve' ? 'blouse' : part];
  const key = JSON.stringify([part, fab.color, fab.zari, fab.embellishDensity, d.pattern.kaliCount, d.pattern.flare, d.pattern.skirtLength, d.body.hip, d.body.bust, motifs, pp]);
  const hit = cache.get(key);
  if (hit) return hit;

  const W = part === 'skirt' ? 1024 : 512, H = part === 'dupatta' ? 512 : 256;
  const hem = (d.body.hip + 40) * (1 + d.pattern.flare * 5);
  const spanU = part === 'skirt' ? hem : part === 'dupatta' ? d.pattern.dupattaWidth : part === 'sleeve' ? d.body.bicep * 1.2 : d.body.bust * 1.08;
  const spanV = part === 'skirt' ? d.pattern.skirtLength : part === 'dupatta' ? d.pattern.dupattaLength * 0.55 : part === 'sleeve' ? Math.max(8, d.pattern.sleeveLength) : d.pattern.blouseLength;
  const data = new Uint8Array(W * H * 4);
  const base = new THREE.Color(fab.color), zari = new THREE.Color(fab.zari), c = new THREE.Color();
  const rgb = { r: 0, g: 0, b: 0 };
  const mc = motifs.map((m) => new THREE.Color(m.color));
  const tl = motifs.map((m) => (m.tile ? decodeTile(m.tile) : null)); // decoded pictures for image motifs
  const tw = motifs.map((m) => (m.tile ? tileDims(m.tile, m.sizeCm).w / 2 : m.sizeCm / 2)); // half-width in cm (a picture is as wide as its proportions say)
  const dens = fab.embellishDensity / 100;

  const flipV = part === 'blouse' || part === 'sleeve'; // lathe / cylinder UVs run bottom → top
  const ps = Math.max(0.2, Math.min(5, pp?.scale ?? 1));
  const pr = ((pp?.rotate ?? 0) * Math.PI) / 180, pcos = Math.cos(pr), psin = Math.sin(pr);
  for (let y = 0; y < H; y++) {
    const v = flipV ? 1 - y / (H - 1) : y / (H - 1);
    for (let x = 0; x < W; x++) {
      const u = x / (W - 1);
      c.copy(base);
      if (part === 'skirt') {
        if (Math.floor(u * d.pattern.kaliCount) % 2) c.multiplyScalar(0.9);
        if (v > 0.9) c.lerp(zari, 0.85);
        else if (dens > 0 && v > 0.86 && v < 0.88) c.lerp(zari, 0.7);
        else if (dens > 0.3 && v > 0.12 && v < 0.8) {
          const gx = Math.floor(x / 8), gy = Math.floor(y / 8);
          const every = Math.max(2, Math.round(9 - dens * 7));
          if ((gx * 7 + gy * 3) % every === 0 && ((x % 8) - 4) ** 2 + ((y % 8) - 4) ** 2 < 5) c.lerp(zari, 0.75);
        }
      } else if (part === 'dupatta') {
        const edge = Math.min(u, 1 - u) * spanU;
        if (edge < 4 || v > 0.95) c.lerp(zari, 0.8);
      } else if (part === 'blouse' && v < 0.06) c.lerp(zari, 0.6);

      // motifs
      for (let k = 0; k < motifs.length; k++) {
        const m = motifs[k];
        const ucm = u * spanU, vcm = v * spanV;
        let cx: number, cy: number;
        if (m.at) {
          cx = m.at.u * spanU;
          cy = m.at.v * spanV;
          // the skirt wraps around: measure the shortest way round
          if (part === 'skirt' && Math.abs(ucm - cx) > spanU / 2) cx += ucm > cx ? spanU : -spanU;
        } else if (m.zone.endsWith('border')) {
          cy = part === 'skirt' ? spanV * 0.83 : spanV * 0.9;
          if (part === 'dupatta' && m.zone === 'dupatta-border') {
            cy = spanV * 0.88;
          }
          cx = (Math.floor(ucm / m.spacingCm) + 0.5) * m.spacingCm;
        } else {
          if (m.zone === 'skirt-allover' && (vcm < spanV * 0.06 || vcm > spanV * 0.8)) continue;
          if (m.zone === 'blouse-back' && (u < 0.32 || u > 0.68)) continue;
          if (m.zone === 'blouse-front' && u > 0.25 && u < 0.75) continue;
          // repeat grid in print space: rotated about the part centre, moved, scaled
          const ru = ucm - spanU / 2 - (pp?.dx ?? 0), rv = vcm - spanV / 2 - (pp?.dy ?? 0);
          const pu = (ru * pcos + rv * psin) / ps + spanU / 2, pv = (-ru * psin + rv * pcos) / ps + spanV / 2;
          const row = Math.floor(pv / m.spacingCm);
          const off = row % 2 ? m.spacingCm / 2 : 0;
          const gy = (row + 0.5) * m.spacingCm;
          const gx = (Math.floor((pu - off) / m.spacingCm) + 0.5) * m.spacingCm + off;
          const ddx = (pu - gx) / tw[k], ddy = -(pv - gy) / (m.sizeCm / 2);
          if (Math.abs(ddx) > 1 || Math.abs(ddy) > 1) continue;
          if (m.tile) {
            const px = tl[k] ? sampleTile(tl[k]!, ddx, ddy) : null;
            if (!px) continue;
            c.setRGB(px[0] / 255, px[1] / 255, px[2] / 255, THREE.SRGBColorSpace);
          } else if (motifInside(m.shape, ddx, ddy)) c.copy(mc[k]);
          else continue;
          const t = TECHNIQUES.find((x) => x.t === m.technique)!;
          if (t.metallic) c.multiplyScalar(0.85 + 0.3 * ((ddx + ddy + 2) / 4));
          break;
        }
        const h = m.sizeCm / 2;
        const dx = (ucm - cx) / tw[k], dy = -(vcm - cy) / h;
        if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) {
          if (m.tile) {
            const px = tl[k] ? sampleTile(tl[k]!, dx, dy) : null;
            if (!px) continue; // outside the picture: fabric shows through
            c.setRGB(px[0] / 255, px[1] / 255, px[2] / 255, THREE.SRGBColorSpace);
          } else if (motifInside(m.shape, dx, dy)) {
            c.copy(mc[k]);
          } else continue;
          const t = TECHNIQUES.find((x) => x.t === m.technique)!;
          if (t.metallic) c.multiplyScalar(0.85 + 0.3 * ((dx + dy + 2) / 4));
          break;
        }
      }
      const i = (y * W + x) * 4;
      c.getRGB(rgb, THREE.SRGBColorSpace);
      data[i] = Math.round(Math.min(1, rgb.r) * 255);
      data[i + 1] = Math.round(Math.min(1, rgb.g) * 255);
      data[i + 2] = Math.round(Math.min(1, rgb.b) * 255);
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  if (cache.size > 24) cache.clear();
  cache.set(key, tex);
  return tex;
}
