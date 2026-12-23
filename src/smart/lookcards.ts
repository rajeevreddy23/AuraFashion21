/** Look cards: eight poster templates drawn on a canvas, ready to save or share. Web only; the page explains that on phones. */
import type { Product } from '@/data/mock';
import { archPath } from '@/components/next/arch';

export type TemplateKey = 'jharokha' | 'cover' | 'invite' | 'swatch' | 'drop' | 'receipt' | 'contact' | 'ticket';
export type SizeKey = 'story' | 'post' | 'square';
export const SIZES: Record<SizeKey, { name: string; w: number; h: number }> = { story: { name: 'Story', w: 1080, h: 1920 }, post: { name: 'Post', w: 1080, h: 1350 }, square: { name: 'Square', w: 1080, h: 1080 } };
export const TEMPLATES: { id: TemplateKey; name: string; line: string }[] = [
  { id: 'jharokha', name: 'Palace window', line: 'Dressed for the day' }, { id: 'cover', name: 'Magazine', line: 'The one they will ask about' },
  { id: 'invite', name: 'Invitation', line: 'What I am wearing' }, { id: 'swatch', name: 'Colour chip', line: 'My colour this season' },
  { id: 'drop', name: 'Poster', line: 'Outfit sorted' }, { id: 'receipt', name: 'Receipt', line: 'One very good decision' },
  { id: 'contact', name: 'Contact sheet', line: 'This one' }, { id: 'ticket', name: 'Ticket', line: 'Admit one outfit' },
];
export const GROUNDS = ['#0D3A30', '#6E1622', '#371044', '#1F3A6E', '#1A191E', '#C8F53B', '#FFB3C7', '#9ED8FF', '#FFD95A', '#F1E4D3'];
export interface CardData { p: Product; line: string; sub: string; ground: string; price: string; colourName: string; hex: string; photo: HTMLImageElement; more: HTMLImageElement[]; cutout: boolean }

const SERIF = 'CormorantGaramond_600SemiBold, Georgia, serif', BLACK = 'PlusJakartaSans_800ExtraBold, Arial, sans-serif', BODY = 'DMSans_500Medium, Arial, sans-serif', BOLD = 'DMSans_700Bold, Arial, sans-serif';
export const CARD_FONTS = ['CormorantGaramond_600SemiBold', 'PlusJakartaSans_800ExtraBold', 'DMSans_500Medium', 'DMSans_700Bold'];
type C = CanvasRenderingContext2D;
export const isLight = (hex: string) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150; };

/** Fill a box with the photo, laid from the top so the head is never cut. */
function photo(c: C, im: HTMLImageElement, x: number, y: number, w: number, h: number, zoom = 1, top = 0.01) {
  const k = Math.max(w / im.width, h / im.height) * zoom, iw = im.width * k, ih = im.height * k;
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.drawImage(im, x + (w - iw) / 2, y - Math.min(ih - h, ih * top), iw, ih);
  c.restore();
}
/** The cut-out garment, whole, with a soft shadow on whatever colour is behind it. */
function pinned(c: C, im: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const k = Math.min(w / im.width, h / im.height), iw = im.width * k, ih = im.height * k;
  c.save(); c.shadowColor = 'rgba(20,20,31,0.3)'; c.shadowBlur = 44; c.shadowOffsetY = 26; c.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); c.restore();
}
function lines(c: C, text: string, w: number): string[] {
  const out: string[] = []; let cur = '';
  for (const word of text.split(/\s+/)) { const t = cur ? `${cur} ${word}` : word; if (c.measureText(t).width > w && cur) { out.push(cur); cur = word; } else cur = t; }
  return cur ? [...out, cur] : out;
}
/** Text that wraps, and shrinks until it fits the lines it is allowed. Returns the y after the last line. */
function words(c: C, text: string, x: number, y: number, w: number, font: string, size: number, color: string, o: { max?: number; lead?: number; align?: CanvasTextAlign; up?: boolean; track?: number } = {}) {
  const { max = 3, lead = 1.02, align = 'left', up = false, track = 0 } = o;
  c.textAlign = align; c.fillStyle = color; c.textBaseline = 'alphabetic';
  let l: string[] = [], s = size;
  for (; s > size * 0.4; s -= 4) { c.font = `${s}px ${font}`; c.letterSpacing = `${track * s}px`; l = lines(c, text, w); if (l.length <= max && l.every((x2) => c.measureText(x2).width <= w)) break; }
  const start = up ? y - (l.length - 1) * s * lead : y + s * 0.8;
  l.forEach((t, i) => c.fillText(t, x, start + i * s * lead));
  c.letterSpacing = '0px';
  return start + (l.length - 1) * s * lead + s * 0.28;
}
const mark = (c: C, x: number, y: number, color: string, align: CanvasTextAlign = 'left') => words(c, 'dressmate', x, y, 500, BLACK, 34, color, { align, max: 1, track: -0.03 });

const DRAW: Record<TemplateKey, (c: C, W: number, H: number, d: CardData) => void> = {
  jharokha(c, W, H, d) {
    const ink = isLight(d.ground) ? '#1B1214' : '#FFFFFF', gold = isLight(d.ground) ? '#7A4A1E' : '#E3C48A';
    c.fillStyle = d.ground; c.fillRect(0, 0, W, H);
    const h = H * 0.68, w = Math.min(W * 0.78, h * 0.72), x = (W - w) / 2, y = H * 0.055;
    c.save(); c.translate(x, y);
    const hole = new Path2D(archPath(w, h, 14)); c.save(); c.clip(hole);
    if (d.cutout) { c.fillStyle = isLight(d.ground) ? '#FFFFFF' : '#EFE4D2'; c.fillRect(0, 0, w, h); pinned(c, d.photo, w * 0.05, h * 0.12, w * 0.9, h * 0.86); } else photo(c, d.photo, 0, 0, w, h);
    c.restore();
    c.strokeStyle = gold; c.lineWidth = 3; c.stroke(new Path2D(archPath(w, h, 1))); c.restore();
    let yy = words(c, d.line, W / 2, y + h + 34, W * 0.84, SERIF, H > 1500 ? 124 : 92, ink, { align: 'center', max: 2, lead: 0.94 });
    yy = words(c, d.sub, W / 2, yy + 14, W * 0.8, BODY, 34, ink, { align: 'center', max: 1 });
    if (d.price) words(c, d.price, W / 2, yy + 14, W * 0.8, BOLD, 38, gold, { align: 'center', max: 1 });
    mark(c, W / 2, H - 58, gold, 'center');
  },
  cover(c, W, H, d) {
    c.fillStyle = d.ground; c.fillRect(0, 0, W, H);
    if (d.cutout) pinned(c, d.photo, 0, H * 0.14, W, H * 0.7); else photo(c, d.photo, 0, 0, W, H, 1.02);
    const g = c.createLinearGradient(0, H * 0.45, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.82)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const top = c.createLinearGradient(0, 0, 0, H * 0.22); top.addColorStop(0, 'rgba(0,0,0,0.5)'); top.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = top; c.fillRect(0, 0, W, H * 0.22);
    words(c, 'Dressmate', W / 2, 44, W * 0.94, SERIF, 250, '#FFFFFF', { align: 'center', max: 1, track: -0.03 });
    const b = d.price ? H - 128 : H - 76;
    c.font = `112px ${SERIF}`;
    const y0 = b - 70;
    words(c, d.line, 60, y0, W * 0.74, SERIF, 128, '#FFFFFF', { up: true, lead: 0.92, max: 4 });
    words(c, d.sub, 62, y0 + 26, W * 0.86, BODY, 34, 'rgba(255,255,255,0.88)', { max: 1 });
    if (d.price) words(c, d.price, 62, y0 + 78, W * 0.6, BOLD, 38, '#FFFFFF', { max: 1 });
  },
  invite(c, W, H, d) {
    const ink = isLight(d.ground) ? '#3A1018' : d.ground;
    c.fillStyle = '#F6EBDA'; c.fillRect(0, 0, W, H);
    c.strokeStyle = ink; c.lineWidth = 3; c.strokeRect(38, 38, W - 76, H - 76); c.lineWidth = 1.2; c.strokeRect(54, 54, W - 108, H - 108);
    for (const [cx, cy] of [[54, 54], [W - 54, 54], [54, H - 54], [W - 54, H - 54]]) { c.beginPath(); c.arc(cx, cy, 34, 0, Math.PI * 2); c.fillStyle = '#F6EBDA'; c.fill(); c.lineWidth = 2; c.stroke(); c.beginPath(); c.arc(cx, cy, 12, 0, Math.PI * 2); c.fillStyle = ink; c.fill(); }
    let y = words(c, d.line, W / 2, H * 0.085, W * 0.74, SERIF, H > 1500 ? 138 : 104, ink, { align: 'center', max: 2, lead: 0.94 });
    y = words(c, d.sub, W / 2, y + 20, W * 0.72, BODY, 34, ink, { align: 'center', max: 2, lead: 1.3 });
    const top = y + 40, h = H - top - 66, w = Math.min(W * 0.66, h * 0.8), x = (W - w) / 2;
    c.save(); c.translate(x, top); c.save(); c.clip(new Path2D(archPath(w, h, 10)));
    if (d.cutout) { c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h); pinned(c, d.photo, w * 0.04, h * 0.1, w * 0.92, h * 0.88); } else photo(c, d.photo, 0, 0, w, h);
    c.restore(); c.strokeStyle = ink; c.lineWidth = 3; c.stroke(new Path2D(archPath(w, h, 1))); c.restore();
    c.save(); c.translate(92, H / 2); c.rotate(-Math.PI / 2); mark(c, 0, -20, ink, 'center'); c.restore();
  },
  swatch(c, W, H, d) {
    c.fillStyle = '#E9E6E0'; c.fillRect(0, 0, W, H);
    const x = 80, y = 80, w = W - 160, h = H - 160, ph = h * (H > 1200 ? 0.66 : 0.6);
    c.fillStyle = '#FFFFFF'; c.fillRect(x, y, w, h);
    if (d.cutout) { c.fillStyle = d.hex; c.fillRect(x, y, w, ph); c.fillStyle = 'rgba(255,255,255,0.62)'; c.fillRect(x, y, w, ph); pinned(c, d.photo, x, y + 20, w, ph - 20); } else photo(c, d.photo, x, y, w, ph);
    c.fillStyle = d.hex; c.fillRect(x + w * 0.62, y + ph - w * 0.18, w * 0.3, w * 0.3);
    c.strokeStyle = '#FFFFFF'; c.lineWidth = 12; c.strokeRect(x + w * 0.62, y + ph - w * 0.18, w * 0.3, w * 0.3);
    let yy = words(c, d.colourName, x + 44, y + ph + 34, w * 0.54, BLACK, 78, '#14141A', { max: 2, lead: 0.98, track: -0.04 });
    yy = words(c, d.hex.toUpperCase(), x + 44, yy + 8, w * 0.5, BODY, 34, '#55555E', { max: 1 });
    yy = words(c, d.line, x + 44, Math.max(yy + 26, y + ph + w * 0.17), w - 88, SERIF, 62, '#14141A', { max: 2, lead: 1 });
    words(c, [d.sub, d.price].filter(Boolean).join('  '), x + 44, yy + 8, w - 88, BODY, 32, '#55555E', { max: 1 });
    mark(c, x + w - 44, y + h - 62, '#14141A', 'right');
  },
  drop(c, W, H, d) {
    const ink = isLight(d.ground) ? '#14141F' : '#FFFFFF';
    c.fillStyle = d.ground; c.fillRect(0, 0, W, H);
    const bottom = words(c, d.line, 54, 56, W - 108, BLACK, H > 1500 ? 224 : 172, ink, { max: 3, lead: 0.88, track: -0.055 });
    const y = Math.min(bottom - 40, H * 0.42), h = H - y - 150;
    if (d.cutout) pinned(c, d.photo, W * 0.04, y + 60, W * 0.92, h - 80);
    else { const w = Math.min(W * 0.62, h * 0.72), yy = Math.max(bottom + 10, y), hh = H - yy - 170; c.save(); c.translate(W / 2, yy + hh / 2); c.rotate(-0.045); c.fillStyle = '#FFFFFF'; c.fillRect(-w / 2 - 18, -hh / 2, w + 36, hh); photo(c, d.photo, -w / 2, -hh / 2 + 18, w, hh - 36); c.restore(); }
    words(c, d.sub, 54, H - 118, W * 0.62, BOLD, 36, ink, { max: 2, lead: 1.15 });
    if (d.price) { c.font = `44px ${BLACK}`; const w = c.measureText(d.price).width + 64; c.fillStyle = ink; c.beginPath(); c.roundRect(W - w - 50, H - 138, w, 84, 42); c.fill(); words(c, d.price, W - w / 2 - 50, H - 114, w, BLACK, 44, d.ground, { align: 'center', max: 1 }); } else mark(c, W - 54, H - 108, ink, 'right');
  },
  receipt(c, W, H, d) {
    c.fillStyle = d.ground; c.fillRect(0, 0, W, H);
    const w = Math.min(W * 0.74, H * 0.62), x = (W - w) / 2, y = 70, h = H - 140, z = 26;
    c.save(); c.translate(W / 2, H / 2); c.rotate(0.018); c.translate(-W / 2, -H / 2);
    c.shadowColor = 'rgba(0,0,0,0.28)'; c.shadowBlur = 50; c.shadowOffsetY = 18; c.fillStyle = '#FBFAF6'; c.beginPath(); c.moveTo(x, y);
    for (let i = 0; i < w / z; i++) { c.lineTo(x + i * z + z / 2, y - 14); c.lineTo(Math.min(x + w, x + (i + 1) * z), y); }
    c.lineTo(x + w, y + h); for (let i = Math.ceil(w / z); i > 0; i--) { c.lineTo(Math.max(x, x + (i - 0.5) * z), y + h + 14); c.lineTo(x + (i - 1) * z, y + h); } c.closePath(); c.fill(); c.shadowColor = 'transparent';
    const L = x + 46, R = x + w - 46, ink = '#17171C';
    let yy = words(c, 'dressmate', W / 2, y + 40, w - 92, BLACK, 66, ink, { align: 'center', max: 1, track: -0.05 });
    const rows: [string, string][] = [['Piece', d.p.category], ['Fabric', d.p.fabric], ['Colour', d.p.color], ['Boutique', d.p.boutique]];
    const foot = 250 + rows.length * 50 + (d.price ? 96 : 0), ph = Math.max(220, y + h - yy - foot);
    c.fillStyle = '#EFECE4'; c.fillRect(L, yy + 14, R - L, ph); if (d.cutout) pinned(c, d.photo, L, yy + 20, R - L, ph - 10); else photo(c, d.photo, L, yy + 14, R - L, ph);
    yy += ph + 34;
    const dash = () => { c.setLineDash([10, 8]); c.strokeStyle = '#A9A69C'; c.lineWidth = 2; c.beginPath(); c.moveTo(L, yy); c.lineTo(R, yy); c.stroke(); c.setLineDash([]); };
    dash(); yy += 14;
    for (const [a, b] of rows) { words(c, a, L, yy, 200, BODY, 30, '#6B6860', { max: 1 }); words(c, b, R, yy, R - L - 190, BODY, 30, ink, { align: 'right', max: 1 }); yy += 50; }
    if (d.price) { yy += 4; dash(); yy += 20; words(c, 'Total', L, yy, 300, BLACK, 48, ink, { max: 1 }); words(c, d.price, R, yy, 420, BLACK, 48, ink, { align: 'right', max: 1 }); yy += 72; }
    words(c, d.line, W / 2, yy + 8, R - L, SERIF, 56, ink, { align: 'center', max: 2, lead: 0.98 });
    let bx = L; let seed = [...d.p.id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7); c.fillStyle = ink;
    while (bx < R - 6) { seed = (seed * 1103515245 + 12345) >>> 0; const bw = 2 + ((seed >> 8) % 4) * 2; c.fillRect(bx, y + h - 78, Math.min(bw, R - bx), 50); bx += bw + 3 + ((seed >> 14) % 3) * 3; }
    c.restore();
  },
  contact(c, W, H, d) {
    c.fillStyle = '#101012'; c.fillRect(0, 0, W, H);
    const cols = 3, rows = H > 1500 ? 3 : 2, gap = 14, top = 60, fw = (W - 100 - gap * (cols - 1)) / cols, bottom = 330, fh = (H - top - bottom - (rows - 1) * 56) / rows;
    const set = [d.photo, ...d.more];
    const pick = Math.min(cols * rows - 1, 4);
    for (let i = 0; i < cols * rows; i++) {
      const x = 50 + (i % cols) * (fw + gap), y = top + Math.floor(i / cols) * (fh + 56), im = i === pick ? d.photo : set[i % set.length];
      photo(c, im, x, y, fw, fh, 1 + ((i * 7) % 4) * 0.16, 0.01 + (i % 3) * 0.05);
      words(c, `${i + 12}A`, x + 4, y + fh + 12, 100, BODY, 22, '#E8A33C', { max: 1 }); c.fillStyle = '#E8A33C'; c.beginPath(); c.moveTo(x + 62, y + fh + 14); c.lineTo(x + 78, y + fh + 22); c.lineTo(x + 62, y + fh + 30); c.fill();
    }
    const px = 50 + (pick % cols) * (fw + gap) + fw / 2, py = top + Math.floor(pick / cols) * (fh + 56) + fh / 2;
    c.strokeStyle = '#F03A2E'; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath();
    for (let a = -0.3; a < Math.PI * 2 + 0.25; a += 0.08) { const k = 1 + a * 0.012; const X = px + Math.cos(a) * fw * 0.54 * k, Y = py + Math.sin(a) * fh * 0.53 * k; if (a === -0.3) c.moveTo(X, Y); else c.lineTo(X, Y); } c.stroke();
    let y = words(c, d.line, 50, H - bottom + 46, W - 100, SERIF, 116, '#FFFFFF', { max: 1 });
    y = words(c, d.sub, 52, y + 12, W - 104, BODY, 34, 'rgba(255,255,255,0.75)', { max: 1 });
    if (d.price) words(c, d.price, 52, y + 14, 500, BOLD, 36, '#E8A33C', { max: 1 });
    mark(c, W - 50, H - 84, '#FFFFFF', 'right');
  },
  ticket(c, W, H, d) {
    c.fillStyle = d.ground; c.fillRect(0, 0, W, H);
    const x = 70, y = 80, w = W - 140, h = H - 160, cut = y + h * (H > 1200 ? 0.72 : 0.62), r = 34, paper = isLight(d.ground) ? '#FFFFFF' : '#F6EBDA';
    c.fillStyle = paper; c.beginPath(); c.roundRect(x, y, w, h, 40); c.fill();
    c.save(); c.beginPath(); c.roundRect(x + 26, y + 26, w - 52, cut - y - 60, 22); c.clip();
    if (d.cutout) { c.fillStyle = d.ground; c.fillRect(x, y, w, h); if (!isLight(d.ground)) { c.fillStyle = 'rgba(255,255,255,0.72)'; c.fillRect(x, y, w, h); } pinned(c, d.photo, x + 26, y + 40, w - 52, cut - y - 80); } else photo(c, d.photo, x + 26, y + 26, w - 52, cut - y - 60);
    c.restore();
    c.fillStyle = d.ground; for (const cx of [x, x + w]) { c.beginPath(); c.arc(cx, cut, r, 0, Math.PI * 2); c.fill(); }
    c.setLineDash([4, 18]); c.lineCap = 'round'; c.lineWidth = 6; c.strokeStyle = d.ground; c.beginPath(); c.moveTo(x + r + 20, cut); c.lineTo(x + w - r - 20, cut); c.stroke(); c.setLineDash([]);
    const ink = '#17171C';
    const yy = words(c, d.line, x + 46, cut + 40, w - 92, BLACK, H > 1500 ? 116 : 88, ink, { max: 2, lead: 0.92, track: -0.05 });
    words(c, d.sub, x + 48, yy + 14, w * 0.6, BODY, 34, ink, { max: 2, lead: 1.2 });
    if (d.price) words(c, d.price, x + w - 48, y + h - 92, 400, BLACK, 50, ink, { align: 'right', max: 1 });
    mark(c, x + 48, y + h - 80, ink);
  },
};

export function drawCard(cv: HTMLCanvasElement, t: TemplateKey, size: SizeKey, d: CardData) {
  const { w, h } = SIZES[size];
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d')!;
  c.imageSmoothingQuality = 'high';
  DRAW[t](c, w, h, d);
}
export const loadImage = (url: string) => new Promise<HTMLImageElement>((ok, no) => { const im = new window.Image(); if (/^https?:/.test(url) && !url.startsWith(window.location.origin)) im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = () => no(new Error('photo')); im.src = url; });
