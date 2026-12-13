/**
 * Stylist notes: reads a design the way a stylist would (colour story, proportion, fabric and season,
 * neckline and jewellery, hair and footwear) and gives each note a one-tap fix where one makes sense.
 * It runs on the device from colour theory and the design's own numbers; it is not a generative model.
 */
import type { Design } from './model';
import type { Metal } from './accessories';
import { hemGap, hsl } from './outfitFit';

export type NoteArea = 'Colour' | 'Proportion' | 'Fabric' | 'Jewellery' | 'Hair & shoes';
export interface StylistNote {
  id: string;
  area: NoteArea;
  tone: 'good' | 'tip' | 'fix';
  title: string;
  text: string;
  fixLabel?: string;
  fix?: (d: Design) => void;
}
export interface StylistReport { score: number; headline: string; occasion: string; palette: string[]; notes: StylistNote[] }

function hex(h: number, s: number, l: number) {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return '#' + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}
const hueGap = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
const warm = (c: ReturnType<typeof hsl>) => c.s > 0.15 && (c.h < 70 || c.h > 300);

function scheme(cols: ReturnType<typeof hsl>[]) {
  const chroma = cols.filter((c) => c.s > 0.18);
  if (chroma.length <= 1) return 'neutral';
  const gaps = chroma.slice(1).map((c) => hueGap(chroma[0].h, c.h));
  const mx = Math.max(...gaps);
  if (mx < 22) return 'tonal';
  if (mx < 65) return 'analogous';
  if (mx > 140) return 'contrast';
  return 'split';
}

function occasionOf(d: Design) {
  const sk = hsl(d.fabrics.skirt.color);
  const heavy = d.fabrics.skirt.gsm >= 180;
  const work = d.fabrics.skirt.embroidery !== 'none' || d.fabrics.blouse.embroidery !== 'none' || d.motifs.length > 0;
  if (d.type === 'lehenga' && warm(sk) && sk.l < 0.5 && (heavy || work)) return 'Wedding or reception';
  if (work && heavy) return 'Festive evening';
  if (sk.l > 0.7 && !heavy) return 'Day event or haldi';
  if (d.fabrics.skirt.gsm < 90) return 'Sangeet or cocktail';
  return 'Festive day';
}

export function stylistReport(d: Design): StylistReport {
  const notes: StylistNote[] = [];
  const sk = hsl(d.fabrics.skirt.color), bl = hsl(d.fabrics.blouse.color), du = hsl(d.fabrics.dupatta.color);
  const hasDupatta = !d.hidden.includes('dupatta') && d.type !== 'blouse';
  const cols = d.type === 'blouse' ? [bl] : hasDupatta ? [sk, bl, du] : [sk, bl];
  const sch = scheme(cols);
  const warmLook = cols.filter(warm).length >= Math.ceil(cols.length / 2);

  // ---- colour story
  const schemeText: Record<string, string> = {
    neutral: 'A quiet, neutral palette. It reads as modern and expensive; let texture and the border do the talking.',
    tonal: 'A tonal look in one colour family. It lengthens the figure and photographs as one clean line.',
    analogous: 'Neighbouring colours that blend softly. A classic, easy palette for long events.',
    contrast: 'Opposite colours that make each other stronger. Bold and festive; keep the jewellery simple so the colours lead.',
    split: 'A two-colour story with a clear lead and a supporting shade.',
  };
  notes.push({ id: 'scheme', area: 'Colour', tone: 'good', title: `Colour story: ${sch}`, text: schemeText[sch] });

  if (d.type !== 'blouse' && hueGap(sk.h, bl.h) < 18 && Math.abs(sk.l - bl.l) < 0.07 && sk.s > 0.15) {
    const target = hex(sk.h, Math.min(1, sk.s * 0.9), sk.l > 0.5 ? Math.max(0.15, sk.l - 0.28) : Math.min(0.85, sk.l + 0.22));
    notes.push({
      id: 'blouse-contrast', area: 'Colour', tone: 'fix', title: 'Blouse blends into the skirt',
      text: 'Blouse and skirt are almost the same shade, so the waist line disappears in photos. A deeper or lighter blouse in the same colour gives shape.',
      fixLabel: 'Shade the blouse', fix: (x) => { x.fabrics.blouse.color = target; },
    });
  }
  if (hasDupatta && hueGap(sk.h, du.h) > 150 && sk.s > 0.25 && du.s > 0.25 && Math.abs(sk.l - du.l) < 0.12) {
    const target = hex(sk.h, Math.min(0.5, sk.s), Math.min(0.88, sk.l + 0.35));
    notes.push({
      id: 'dupatta-clash', area: 'Colour', tone: 'tip', title: 'Dupatta competes with the skirt',
      text: 'Both are strong, opposite colours at the same depth. A pale tint of the skirt colour lets the skirt stay the hero.',
      fixLabel: 'Soften the dupatta', fix: (x) => { x.fabrics.dupatta.color = target; },
    });
  }
  const zari = hsl(d.fabrics.skirt.zari);
  if (d.type !== 'blouse' && hueGap(zari.h, sk.h) < 12 && Math.abs(zari.l - sk.l) < 0.08) {
    const z = warmLook ? '#C8B98A' : '#C8CCD2';
    notes.push({
      id: 'zari', area: 'Colour', tone: 'tip', title: 'The border disappears',
      text: 'The border thread is the same colour as the skirt, so the hem has no finish. A metallic thread outlines the silhouette.',
      fixLabel: warmLook ? 'Champagne border' : 'Silver border', fix: (x) => { x.fabrics.skirt.zari = z; x.fabrics.dupatta.zari = z; },
    });
  }

  // ---- proportion
  if (d.type !== 'blouse') {
    const gap = hemGap(d, d.body);
    const ideal = Math.round((d.body.height * 0.6 + (d.body.heel ?? 0) - 1) * 10) / 10;
    if (gap > 8 || gap < -1) {
      notes.push({
        id: 'length', area: 'Proportion', tone: 'fix', title: gap > 8 ? `Hem ends ${gap.toFixed(0)} cm above the floor` : `Hem drags ${Math.abs(gap).toFixed(0)} cm`,
        text: `With a ${d.body.heel ?? 0} cm heel, a floor-length skirt for this body is about ${ideal} cm. Just off the floor gives the longest line.`,
        fixLabel: `Set length to ${ideal} cm`, fix: (x) => { x.pattern.skirtLength = ideal; },
      });
    } else notes.push({ id: 'length-ok', area: 'Proportion', tone: 'good', title: 'Length is right', text: 'The hem clears the floor with the planned heel, so it moves without catching.' });

    if (d.body.height < 158 && d.pattern.flare > 0.65 && d.type === 'lehenga') {
      notes.push({
        id: 'flare-petite', area: 'Proportion', tone: 'tip', title: 'A very full skirt on a petite frame',
        text: 'Lots of flare widens the lower half and shortens the figure. A softer A-line keeps the volume but adds height.',
        fixLabel: 'Soften the flare', fix: (x) => { x.pattern.flare = 0.55; },
      });
    }
    if (d.fabrics.skirt.gsm > 250 && d.pattern.kaliCount > 10) {
      notes.push({
        id: 'kali-weight', area: 'Proportion', tone: 'tip', title: 'Heavy fabric in many panels',
        text: `${d.pattern.kaliCount} panels of ${d.fabrics.skirt.gsm} gsm fabric get heavy at the waist. Fewer, wider panels hang more cleanly.`,
        fixLabel: 'Use 8 panels', fix: (x) => { x.pattern.kaliCount = 8; },
      });
    }
  }
  if (d.pattern.blouseLength < 32 && d.body.height > 170) {
    notes.push({
      id: 'crop', area: 'Proportion', tone: 'tip', title: 'Short blouse on a tall frame',
      text: 'A slightly longer blouse balances a long torso and keeps the midriff gap neat when the arms lift.',
      fixLabel: 'Lengthen to 36 cm', fix: (x) => { x.pattern.blouseLength = 36; },
    });
  }

  // ---- fabric and season
  const g = d.fabrics.skirt.gsm;
  notes.push({
    id: 'season', area: 'Fabric', tone: 'good',
    title: g > 250 ? 'Best for cool evenings' : g < 90 ? 'Light and airy' : 'Works across seasons',
    text: g > 250 ? `${d.fabrics.skirt.name} is heavy (${g} gsm). Great for winter weddings and indoor halls; warm for an outdoor summer day.`
      : g < 90 ? `${d.fabrics.skirt.name} is light (${g} gsm). Comfortable in summer and moves beautifully when dancing.`
      : `${d.fabrics.skirt.name} (${g} gsm) is comfortable for most of the year.`,
  });
  if (hasDupatta && d.fabrics.dupatta.gsm > d.fabrics.skirt.gsm * 1.3 && d.fabrics.dupatta.gsm > 120) {
    notes.push({
      id: 'dupatta-weight', area: 'Fabric', tone: 'tip', title: 'Dupatta heavier than the skirt',
      text: 'A heavy dupatta pulls on the shoulder and flattens the skirt\'s volume. Organza or net keeps it floating.',
      fixLabel: 'Lighter dupatta', fix: (x) => { x.fabrics.dupatta.gsm = Math.min(x.fabrics.dupatta.gsm, 60); x.fabrics.dupatta.bending = Math.min(x.fabrics.dupatta.bending, 20); },
    });
  }

  // ---- jewellery
  const metalName: Record<Metal, string> = { gold: 'Gold', antique: 'Antique gold', silver: 'Silver', rose: 'Rose gold', pearl: 'Pearl' };
  const metal: Metal = warmLook ? (sk.l < 0.35 ? 'antique' : 'gold') : bl.l > 0.75 || sk.l > 0.75 ? 'pearl' : 'silver';
  const deep = d.pattern.neckDepthFront >= 18;
  const necklaceSize = deep ? 40 : 62;
  const neck = (d.accessories ?? []).find((a) => a.kind === 'necklace');
  if (!neck) {
    notes.push({
      id: 'necklace', area: 'Jewellery', tone: 'tip', title: deep ? 'A short necklace for the deep neck' : 'A long haar for the high neck',
      text: deep ? `The ${d.pattern.neckDepthFront} cm neckline leaves space for a choker or short necklace. ${metalName[metal]} suits this palette.`
        : `A high neck needs a long necklace that falls below it. ${metalName[metal]} suits this palette.`,
      fixLabel: 'Add the necklace',
      fix: (x) => { x.accessories = [...(x.accessories ?? []), { uid: 'a' + Date.now().toString(36), kind: 'necklace', metal, size: necklaceSize, bead: 6 }]; },
    });
  } else if (neck.metal !== metal && !(warmLook && (neck.metal === 'gold' || neck.metal === 'antique' || neck.metal === 'rose'))) {
    notes.push({
      id: 'metal', area: 'Jewellery', tone: 'tip', title: `${warmLook ? 'Warm' : 'Cool'} palette, ${neck.metal} jewellery`,
      text: `${warmLook ? 'Warm colours glow next to gold tones' : 'Cool colours look crisper next to silver or pearl'}. Switching the metal ties the look together.`,
      fixLabel: `Switch to ${metalName[metal].toLowerCase()}`, fix: (x) => { x.accessories = (x.accessories ?? []).map((a) => (a.kind === 'buttons' ? a : { ...a, metal })); },
    });
  } else notes.push({ id: 'metal-ok', area: 'Jewellery', tone: 'good', title: 'Jewellery matches the palette', text: 'The metal tone sits well with the colours of the outfit.' });

  // ---- hair and footwear
  const backDeep = d.pattern.neckDepthBack >= 20;
  const hair = backDeep || deep ? 'bun' : 'long';
  if (d.hairStyle !== hair) {
    notes.push({
      id: 'hair', area: 'Hair & shoes', tone: 'tip', title: hair === 'bun' ? 'Hair up to show the neckline' : 'Open hair with the high neck',
      text: hair === 'bun' ? `The ${backDeep ? 'back' : 'front'} neckline is the detail here. A low bun shows it off and keeps hair off the embroidery.` : 'A closed neckline balances well with soft, open hair framing the face.',
      fixLabel: hair === 'bun' ? 'Show with a bun' : 'Show with open hair', fix: (x) => { x.hairStyle = hair; },
    });
  }
  if (d.type !== 'blouse') {
    notes.push({
      id: 'shoes', area: 'Hair & shoes', tone: 'good',
      title: (d.body.heel ?? 0) >= 6 ? `Plan for a ${d.body.heel} cm heel` : 'Flats or a low heel',
      text: (d.body.heel ?? 0) >= 6 ? 'The length is cut for this heel. Wear the same height at the fitting, or the hem will drag or float.' : 'The length is cut for flats. Juttis or kolhapuris keep it comfortable through a long event.',
    });
  }

  const fixes = notes.filter((n) => n.tone === 'fix').length, tips = notes.filter((n) => n.tone === 'tip').length;
  const score = Math.max(40, 100 - fixes * 14 - tips * 6);
  const headline = fixes ? `${fixes} thing${fixes > 1 ? 's' : ''} to fix before the fitting` : tips ? `Ready to wear, with ${tips} finishing touch${tips > 1 ? 'es' : ''}` : 'Styled and ready';
  const palette = [d.fabrics.skirt.color, d.fabrics.blouse.color, ...(hasDupatta ? [d.fabrics.dupatta.color] : []), d.fabrics.skirt.zari];
  return { score, headline, occasion: occasionOf(d), palette, notes };
}
