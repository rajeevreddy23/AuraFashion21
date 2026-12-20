/**
 * Export Service: download a view, all views, a design sheet, or a boutique reference sheet (PNG).
 * Web composes sheets on a canvas; phones share the single images. Nothing here claims to be a sewing pattern.
 */
import { Platform } from 'react-native';
import { downloadPng, downloadUri } from '@/sketch/exportImage';
import { fabricById, VIEW_LABEL, ViewKey, WORLD_INFO } from './catalog';
import { describeSpec, SPEC_FIELDS } from './spec';
import { AiDesign } from './store';

const safe = (s: string) => s.replace(/[^a-z0-9-_ ]/gi, '').trim().replace(/\s+/g, '-') || 'dressmate-design';

/** Rasterise an on-screen SVG (the live sketch) by the nativeID of its host view. Web only. */
export async function svgHostToPng(domId: string, w = 900, h = 1200, bg = '#FFFFFF'): Promise<string> {
  if (Platform.OS !== 'web') throw new Error('Sketch download works on the website for now');
  const svg = document.getElementById(domId)?.querySelector('svg');
  if (!svg) throw new Error('Nothing to export');
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('width', String(w));
  clone.setAttribute('height', String(h));
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
  const img = await loadImg(url);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return c.toDataURL('image/png').split(',')[1];
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Image could not load')); i.src = src; });
}
/** Signed result links are fetched as blobs so the canvas stays exportable. */
async function blobImg(uri: string): Promise<HTMLImageElement | null> {
  try {
    if (uri.startsWith('data:')) return await loadImg(uri);
    const b = await (await fetch(uri)).blob();
    return await loadImg(URL.createObjectURL(b));
  } catch { return null; }
}

export async function downloadView(d: AiDesign, v: ViewKey) {
  const r = d.renders[v];
  if (!r) throw new Error('Generate this view first');
  await downloadUri(r.uri, `${d.name}-${v}`);
}

export async function downloadAll(d: AiDesign) {
  const views = (Object.keys(d.renders) as ViewKey[]).filter((v) => d.renders[v]);
  if (!views.length) throw new Error('Generate a view first');
  for (const v of views) { await downloadView(d, v); await new Promise((r) => setTimeout(r, 400)); }
  for (const t of d.tryons) for (const v of Object.keys(t.views) as ViewKey[]) { await downloadUri(t.views[v]!.uri, `${d.name}-tryon-${v}`); await new Promise((r) => setTimeout(r, 400)); }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number) {
  const words = text.split(/\s+/);
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, x, y); y += lh; line = w; } else line = t;
  }
  if (line) { ctx.fillText(line, x, y); y += lh; }
  return y;
}

/** Notes a tailor can start a conversation from. Deliberately general: no invented measurements. */
export function constructionNotes(d: AiDesign): string[] {
  const s = d.spec, out: string[] = [];
  const f = fabricById(s.fabric);
  if (s.silhouette === 'Corset fit') out.push('Corset bodice: boning in the seams, firm interfacing, back or side closure.');
  if (s.silhouette === 'Bodycon') out.push('Close fit: stretch fabric or a well-placed zip so it can be put on.');
  if (s.silhouette === 'A-line' || s.silhouette === 'Fit and flare') out.push('Flared skirt: panels or circle cut from the waist seam.');
  if (s.silhouette === 'Layered') out.push('Layered skirt: tiers gathered onto the one below.');
  if (s.silhouette === 'Pleated') out.push('Pleated: knife or box pleats set into the waistband.');
  if (s.back === 'Backless' || s.back === 'Low back') out.push('Open back: stay tape along the edge so it does not gape; consider built-in cups.');
  if (s.back === 'Lace-up back') out.push('Lace-up back: eyelets or loops with a modesty panel behind.');
  if ((s.details ?? []).includes('Cut-outs')) out.push('Cut-outs: finish edges with facing or binding.');
  if (s.sleeves === 'Mesh sleeve' || /mesh/i.test(s.fabric ?? '')) out.push('Mesh: French or bound seams, it shows through.');
  if (f) out.push(`${f.name}: ${f.texture.toLowerCase()}; drape is ${f.drape}.`);
  out.push('Fit and size are confirmed by the tailor with real measurements.');
  return out;
}

export async function designSheet(d: AiDesign, opts: { boutique?: boolean } = {}) {
  if (Platform.OS !== 'web') {
    // phones: share each image; the full sheet is made on the website
    await downloadAll(d);
    return;
  }
  const W = 1600, H = opts.boutique ? 2300 : 2000;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  const genz = d.world === 'genz';
  ctx.fillStyle = genz ? '#FFFFFF' : '#FBF8F3'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = genz ? '#5B2EFF' : '#7A1B27'; ctx.fillRect(0, 0, W, 14);
  ctx.fillStyle = '#14121F';
  ctx.font = genz ? '800 56px "Plus Jakarta Sans", sans-serif' : '600 64px "Cormorant Garamond", serif';
  ctx.fillText(d.name, 70, 110);
  ctx.font = '500 24px "DM Sans", sans-serif'; ctx.fillStyle = '#6B6575';
  ctx.fillText(`${WORLD_INFO[d.world].name} · Dressmate design sheet${opts.boutique ? ' for boutiques' : ''} · ${new Date().toLocaleDateString('en-IN')}`, 70, 152);

  const views = (['front', 'back', 'left', 'right', 'three_quarter_front', 'three_quarter_back', 'closeup'] as ViewKey[]).filter((v) => d.renders[v]).slice(0, 4);
  const cw = (W - 140 - 30 * 3) / 4, ch = cw * 1.33;
  for (let i = 0; i < 4; i++) {
    const x = 70 + i * (cw + 30), y = 200;
    ctx.fillStyle = '#F1EEF6'; ctx.fillRect(x, y, cw, ch);
    const v = views[i];
    if (v) {
      const img = await blobImg(d.renders[v]!.uri);
      if (img) { const sc = Math.min(cw / img.width, ch / img.height); ctx.drawImage(img, x + (cw - img.width * sc) / 2, y + (ch - img.height * sc) / 2, img.width * sc, img.height * sc); }
      ctx.fillStyle = '#14121F'; ctx.font = '600 22px "DM Sans", sans-serif'; ctx.fillText(VIEW_LABEL[v], x, y + ch + 32);
    }
  }
  let y = 200 + ch + 90;
  ctx.fillStyle = '#14121F'; ctx.font = '700 30px "Plus Jakarta Sans", sans-serif'; ctx.fillText('Design', 70, y); y += 40;
  ctx.font = '400 24px "DM Sans", sans-serif';
  y = wrap(ctx, `${describeSpec(d.spec)}.`, 70, y, W - 140, 34) + 10;
  for (const f of SPEC_FIELDS) {
    const v = d.spec[f.key];
    if (!v || (Array.isArray(v) && !v.length)) continue;
    ctx.font = '600 22px "DM Sans", sans-serif'; ctx.fillText(`${f.label}:`, 70, y);
    ctx.font = '400 22px "DM Sans", sans-serif'; y = wrap(ctx, Array.isArray(v) ? v.join(', ') : String(v), 260, y, W - 340, 30);
  }
  const mods = d.chat.filter((l) => l.who === 'me').slice(-6).map((l) => l.text);
  if (mods.length) {
    y += 20; ctx.font = '700 30px "Plus Jakarta Sans", sans-serif'; ctx.fillText('Your changes', 70, y); y += 40;
    ctx.font = '400 22px "DM Sans", sans-serif';
    for (const m of mods) y = wrap(ctx, `• ${m}`, 70, y, W - 140, 30);
  }
  if (opts.boutique) {
    y += 20; ctx.font = '700 30px "Plus Jakarta Sans", sans-serif'; ctx.fillText('For the boutique', 70, y); y += 40;
    ctx.font = '400 22px "DM Sans", sans-serif';
    const f = fabricById(d.spec.fabric);
    if (f?.metres) y = wrap(ctx, `Typical fabric: ${f.metres}. Estimate only, the boutique confirms.`, 70, y, W - 140, 30);
    const sz = d.size ?? {};
    const given = [['Bust', sz.bust], ['Waist', sz.waist], ['Hips', sz.hips], ['Length', sz.length]].filter(([, v]) => v);
    y = wrap(ctx, given.length ? `Customer measurements (as entered): ${given.map(([k, v]) => `${k} ${v}`).join(', ')}` : 'Customer measurements: not entered yet.', 70, y, W - 140, 30);
    if (sz.notes) y = wrap(ctx, `Customer notes: ${sz.notes}`, 70, y, W - 140, 30);
    for (const n of constructionNotes(d)) y = wrap(ctx, `• ${n}`, 70, y, W - 140, 30);
  }
  ctx.fillStyle = '#8A8494'; ctx.font = '400 20px "DM Sans", sans-serif';
  wrap(ctx, 'AI-generated design visual. It is not a production-ready sewing pattern and does not show exact fit. Made with Dressmate.', 70, H - 60, W - 140, 28);
  await downloadPng(c.toDataURL('image/png').split(',')[1], `${safe(d.name)}-${opts.boutique ? 'boutique-sheet' : 'design-sheet'}`);
}

export async function shareDesign(d: AiDesign) {
  const text = `${d.name}: ${describeSpec(d.spec)}. Designed in Dressmate.`;
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && (navigator as Navigator & { share?: (x: object) => Promise<void> }).share) {
    try { await (navigator as Navigator & { share: (x: object) => Promise<void> }).share({ title: d.name, text }); return true; } catch { return false; }
  }
  if (Platform.OS === 'web' && navigator.clipboard) { await navigator.clipboard.writeText(text); return 'copied'; }
  return false;
}
