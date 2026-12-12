/**
 * Design assistant: turns a plain-language description ("maroon bridal lehenga in Kanchipuram silk with zari
 * border, full sleeves and a gold necklace") into a structured, editable design spec, and applies it to the
 * design. It runs on the device and reads keywords — it is not a generative AI model, and every field it fills
 * shows which words it came from so the designer can check and change it.
 */
import type { Accessory, AccessoryKind } from './accessories';
import { FABRIC_PRESETS, type Design, type GarmentType } from './model';
import type { MotifShape, Technique, Zone } from './motifs';

export interface SpecField<T> { value: T; from: string | null }
export interface DesignSpec {
  type: SpecField<GarmentType>;
  occasion: SpecField<string>;
  colour: SpecField<{ name: string; hex: string }>;
  accent: SpecField<{ name: string; hex: string }>;
  fabric: SpecField<string>; // FABRIC_PRESETS name
  silhouette: SpecField<'straight' | 'a-line' | 'flared' | 'ball'>;
  sleeve: SpecField<'sleeveless' | 'cap' | 'elbow' | 'full'>;
  neckline: SpecField<'high' | 'round' | 'sweetheart' | 'deep'>;
  work: SpecField<Technique | 'none'>;
  motif: SpecField<MotifShape>;
  accessories: SpecField<AccessoryKind[]>;
}

export const COLOURS: { name: string; hex: string; words: string[] }[] = [
  { name: 'Maroon', hex: '#7A1530', words: ['maroon', 'wine', 'burgundy', 'oxblood'] },
  { name: 'Bridal red', hex: '#B3122E', words: ['red', 'sindoor', 'bridal red', 'scarlet'] },
  { name: 'Rani pink', hex: '#D11E6B', words: ['rani', 'magenta', 'hot pink', 'fuchsia'] },
  { name: 'Blush pink', hex: '#EBB4C0', words: ['pink', 'blush', 'baby pink', 'rose'] },
  { name: 'Peach', hex: '#F3B79B', words: ['peach', 'apricot', 'coral'] },
  { name: 'Haldi yellow', hex: '#E8B421', words: ['yellow', 'haldi', 'turmeric', 'mustard', 'marigold'] },
  { name: 'Orange', hex: '#E5731E', words: ['orange', 'saffron', 'kesari'] },
  { name: 'Emerald', hex: '#0B6B48', words: ['emerald', 'bottle green', 'green'] },
  { name: 'Mint', hex: '#A7D7C0', words: ['mint', 'sage', 'pista', 'pistachio'] },
  { name: 'Mehendi green', hex: '#6E7A2B', words: ['mehendi', 'olive', 'henna'] },
  { name: 'Peacock blue', hex: '#0F5E7A', words: ['peacock', 'teal'] },
  { name: 'Navy', hex: '#1F2F5C', words: ['navy', 'midnight', 'dark blue'] },
  { name: 'Royal blue', hex: '#2647A8', words: ['blue', 'royal blue', 'cobalt'] },
  { name: 'Lilac', hex: '#B79AD1', words: ['lilac', 'lavender', 'mauve'] },
  { name: 'Purple', hex: '#5B2A7E', words: ['purple', 'violet', 'plum', 'jamuni'] },
  { name: 'Ivory', hex: '#F2EBDD', words: ['ivory', 'cream', 'off white', 'off-white', 'beige'] },
  { name: 'White', hex: '#FAFAF7', words: ['white'] },
  { name: 'Black', hex: '#1A1A1E', words: ['black'] },
  { name: 'Gold', hex: '#C9A24D', words: ['gold', 'golden'] },
  { name: 'Silver', hex: '#C8CCD2', words: ['silver'] },
];

const OCCASIONS: { name: string; words: string[]; type?: GarmentType; colour?: string; work?: Technique; sil?: DesignSpec['silhouette']['value'] }[] = [
  { name: 'Wedding (bride)', words: ['bridal', 'bride', 'wedding', 'shaadi', 'muhurtham', 'pheras'], type: 'lehenga', colour: 'Bridal red', work: 'zari', sil: 'ball' },
  { name: 'Reception', words: ['reception', 'cocktail', 'gala'], colour: 'Navy', work: 'sequin', sil: 'flared' },
  { name: 'Sangeet', words: ['sangeet', 'dance', 'garba', 'dandiya', 'navratri'], colour: 'Rani pink', work: 'mirror', sil: 'flared' },
  { name: 'Mehendi', words: ['mehendi', 'mehndi'], colour: 'Mehendi green', work: 'resham', sil: 'a-line' },
  { name: 'Haldi', words: ['haldi'], colour: 'Haldi yellow', work: 'print', sil: 'a-line' },
  { name: 'Festive', words: ['festive', 'diwali', 'pooja', 'puja', 'eid', 'onam', 'pongal', 'ugadi', 'festival'], work: 'zari', sil: 'a-line' },
  { name: 'Party', words: ['party', 'birthday', 'evening'], work: 'sequin', sil: 'flared' },
  { name: 'Everyday', words: ['casual', 'daily', 'office', 'work', 'college', 'simple'], work: 'print', sil: 'straight' },
];

const FABRIC_WORDS: [string, string[]][] = [
  ['Kanchipuram Silk', ['kanchipuram', 'kanjivaram', 'kanchi']],
  ['Banarasi Katan Silk', ['banarasi', 'benarasi', 'katan']],
  ['Pure Varanasi Raw Silk Brocade', ['varanasi', 'raw silk', 'brocade silk']],
  ['Brocade Jacquard', ['brocade', 'jacquard']],
  ['Silk Velvet', ['velvet']],
  ['Organza Net', ['organza', 'net']],
  ['Georgette', ['georgette']],
  ['Silk Chiffon', ['chiffon']],
  ['Moss Crepe', ['crepe']],
  ['Tissue Zari', ['tissue']],
  ['Bridal Tulle', ['tulle']],
  ['Chantilly Lace', ['lace']],
  ['Duchess Satin', ['satin']],
  ['Handloom Linen', ['linen']],
  ['Mulmul Cotton', ['cotton', 'mulmul', 'khadi']],
  ['Indigo Denim', ['denim']],
  ['Merino Wool Suiting', ['wool', 'woollen']],
  ['Lambskin Leather', ['leather']],
  ['Polyester Blend', ['polyester', 'synthetic']],
];

const find = <T,>(text: string, list: [T, string[]][]): { value: T; from: string } | null => {
  let best: { value: T; from: string; at: number } | null = null;
  for (const [value, words] of list)
    for (const w of words) {
      const at = text.search(new RegExp(`\\b${w.replace(/[-]/g, '[- ]')}\\b`));
      if (at >= 0 && (!best || at < best.at)) best = { value, from: w, at };
    }
  return best ? { value: best.value, from: best.from } : null;
};

export function parseDescription(input: string): DesignSpec {
  const t = ` ${input.toLowerCase().replace(/[^a-z0-9 \-]/g, ' ')} `;
  const occ = find(t, OCCASIONS.map((o) => [o, o.words]));
  const type = find<GarmentType>(t, [['saree', ['saree', 'sari']], ['gown', ['gown', 'anarkali', 'dress']], ['blouse', ['blouse only', 'just a blouse', 'blouse alone']], ['lehenga', ['lehenga', 'lehnga', 'ghagra', 'chaniya', 'half saree', 'langa']]]);
  // colours: the first is the main colour, a second (or "with … border") is the accent
  const found = COLOURS.map((c) => {
    let at = -1, from = '';
    for (const w of c.words) { const i = t.search(new RegExp(`\\b${w}\\b`)); if (i >= 0 && (at < 0 || i < at)) { at = i; from = w; } }
    return { c, at, from };
  }).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at);
  const main = found.find((f) => f.c.name !== 'Gold' && f.c.name !== 'Silver') ?? found[0];
  const accent = found.find((f) => f !== main);
  const occColour = occ?.value.colour ? COLOURS.find((c) => c.name === occ.value.colour) : undefined;
  const fabric = find(t, FABRIC_WORDS);
  const sil = find<DesignSpec['silhouette']['value']>(t, [['ball', ['ball gown', 'can can', 'cancan', 'heavy flare', 'voluminous', 'very flared', 'huge']], ['flared', ['flared', 'flare', 'umbrella', 'circular', 'kalidar', 'twirl']], ['a-line', ['a-line', 'a line', 'aline']], ['straight', ['straight', 'pencil', 'sheath', 'fitted skirt']]]);
  const sleeve = find<DesignSpec['sleeve']['value']>(t, [['sleeveless', ['sleeveless', 'no sleeves', 'strapless', 'halter']], ['full', ['full sleeves', 'full sleeve', 'long sleeves', 'long sleeve']], ['elbow', ['elbow', 'three quarter', '3 4 sleeves', 'half sleeves', 'half sleeve']], ['cap', ['cap sleeve', 'cap sleeves', 'short sleeves', 'short sleeve', 'puff']]]);
  const neck = find<DesignSpec['neckline']['value']>(t, [['deep', ['deep neck', 'plunging', 'deep v', 'v neck', 'deep back']], ['sweetheart', ['sweetheart']], ['high', ['high neck', 'collar', 'boat neck', 'boat']], ['round', ['round neck', 'round']]]);
  const work = find<Technique | 'none'>(t, [['zari', ['zari', 'zardozi', 'gota', 'kasab']], ['sequin', ['sequin', 'sequins', 'sitara', 'sparkle', 'shimmer']], ['mirror', ['mirror', 'abhla', 'sheesha']], ['resham', ['resham', 'thread work', 'threadwork', 'embroidery', 'chikankari', 'aari']], ['print', ['print', 'printed', 'block print', 'bandhani', 'kalamkari', 'ajrakh']], ['none', ['plain', 'no work', 'minimal']]]);
  const motif = find<MotifShape>(t, [['peacock', ['peacock', 'mor']], ['paisley', ['paisley', 'kairi', 'mango']], ['lotus', ['lotus', 'kamal', 'floral', 'flower']], ['leaf', ['leaf', 'leaves', 'vine']], ['star', ['star', 'stars']], ['butti', ['butti', 'buti', 'polka', 'dots']]]);
  const acc: AccessoryKind[] = [];
  const accFrom: string[] = [];
  for (const [kind, words] of [['necklace', ['necklace', 'haar', 'choker', 'jewellery', 'jewelry']], ['waist-chain', ['kamarbandh', 'waist chain', 'belt', 'kamar']], ['latkan', ['latkan', 'tassel', 'tassels']], ['back-dori', ['dori', 'back tie', 'tie up']], ['buttons', ['button', 'buttons', 'potli']]] as [AccessoryKind, string[]][]) {
    const w = words.find((x) => t.includes(` ${x}`));
    if (w) { acc.push(kind); accFrom.push(w); }
  }
  return {
    type: type ? { value: type.value, from: type.from } : { value: occ?.value.type ?? 'lehenga', from: occ?.value.type ? occ.from : null },
    occasion: occ ? { value: occ.value.name, from: occ.from } : { value: 'Festive', from: null },
    colour: main ? { value: { name: main.c.name, hex: main.c.hex }, from: main.from } : occColour ? { value: { name: occColour.name, hex: occColour.hex }, from: occ!.from } : { value: { name: 'Maroon', hex: '#7A1530' }, from: null },
    accent: accent ? { value: { name: accent.c.name, hex: accent.c.hex }, from: accent.from } : { value: { name: 'Gold', hex: '#C9A24D' }, from: null },
    fabric: fabric ? { value: fabric.value, from: fabric.from } : { value: occ?.value.name === 'Everyday' ? 'Mulmul Cotton' : 'Banarasi Katan Silk', from: null },
    silhouette: sil ? { value: sil.value, from: sil.from } : { value: occ?.value.sil ?? 'a-line', from: occ?.value.sil ? occ.from : null },
    sleeve: sleeve ? { value: sleeve.value, from: sleeve.from } : { value: 'cap', from: null },
    neckline: neck ? { value: neck.value, from: neck.from } : { value: 'sweetheart', from: null },
    work: work ? { value: work.value, from: work.from } : { value: occ?.value.work ?? 'zari', from: occ?.value.work ? occ.from : null },
    motif: motif ? { value: motif.value, from: motif.from } : { value: 'paisley', from: null },
    accessories: { value: acc, from: accFrom.length ? accFrom.join(', ') : null },
  };
}

export const SIL = { straight: { flare: 0.08, kalis: 6 }, 'a-line': { flare: 0.35, kalis: 8 }, flared: { flare: 0.7, kalis: 12 }, ball: { flare: 0.95, kalis: 16 } } as const;
export const SLEEVE = { sleeveless: 0, cap: 8, elbow: 26, full: 52 } as const;
export const NECK = { high: [8, 12], round: [14, 18], sweetheart: [18.5, 22], deep: [24, 28] } as const;

/** write the spec into a design (keeps the body measurements and the design's id) */
export function applySpec(d: Design, s: DesignSpec, uid: () => string) {
  d.type = s.type.value;
  const preset = FABRIC_PRESETS.find((f) => f.name === s.fabric.value) ?? FABRIC_PRESETS[0];
  const zari = s.accent.value.hex;
  const embroidery = s.work.value === 'zari' ? 'zardozi' : s.work.value === 'sequin' || s.work.value === 'mirror' ? 'mukaish' : s.work.value === 'resham' ? 'cutdana' : 'none';
  const density = s.work.value === 'none' ? 0 : s.work.value === 'print' ? 25 : s.occasion.value.startsWith('Wedding') ? 75 : 50;
  d.fabrics.skirt = { ...preset, color: s.colour.value.hex, zari, embroidery, embellishDensity: density };
  d.fabrics.blouse = { ...preset, color: s.colour.value.hex, zari, embroidery, embellishDensity: density };
  const dup = FABRIC_PRESETS.find((f) => f.name === (s.type.value === 'saree' ? preset.name : 'Organza Net')) ?? preset;
  d.fabrics.dupatta = { ...dup, color: s.type.value === 'saree' ? s.colour.value.hex : s.accent.value.name === 'Gold' ? '#F2D9A0' : s.accent.value.hex, zari, embroidery: 'mukaish', embellishDensity: Math.round(density * 0.6) };
  d.pattern.flare = SIL[s.silhouette.value].flare;
  d.pattern.kaliCount = SIL[s.silhouette.value].kalis;
  d.pattern.sleeveLength = SLEEVE[s.sleeve.value];
  [d.pattern.neckDepthFront, d.pattern.neckDepthBack] = NECK[s.neckline.value];
  if (s.work.value !== 'none') {
    const zone: Zone = s.type.value === 'blouse' ? 'blouse-front' : 'skirt-border';
    d.motifs = [{ uid: uid(), shape: s.motif.value, zone, technique: s.work.value, sizeCm: 6, spacingCm: 10, color: zari }];
  } else d.motifs = [];
  const sizes: Record<AccessoryKind, number> = { necklace: 48, 'waist-chain': 30, latkan: 12, 'back-dori': 26, buttons: 6 };
  d.accessories = s.accessories.value.map((kind): Accessory => ({ uid: uid(), kind, metal: s.accent.value.name === 'Silver' ? 'silver' : 'gold', size: sizes[kind], bead: kind === 'buttons' ? 12 : kind === 'latkan' || kind === 'back-dori' ? 4 : 6 }));
  d.name = `${s.colour.value.name} ${s.occasion.value.split(' (')[0]} ${s.type.value[0].toUpperCase() + s.type.value.slice(1)}`;
}
