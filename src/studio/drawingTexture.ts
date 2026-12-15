/**
 * 2D → 3D live drawing bridge.
 * The free drawing layers of a sketch view (pen, brush, shapes, stamps) are turned into one transparent
 * SVG of the 600 x 800 artboard. The 3D window rasterises it and projects it onto the garment from the
 * front (front view) or the back (back view), so whatever is drawn on the 2D croquis shows on the model.
 * Pure string building here (no DOM), so it is cheap to run on every edit and easy to test.
 */
import { motifPath, MotifShape } from './motifs';
import { ART_H, ART_W, Shape, SketchView } from '../sketch/types';

const esc = (s: string) => s.replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]!));
const n = (v: number) => (Number.isFinite(v) ? Math.round(v * 100) / 100 : 0);
/** only plain colours reach the SVG (a stored value can never inject markup) */
const col = (c: string | undefined, fallback: string) => (c && /^(#[0-9a-fA-F]{3,8}|none|rgba?\([\d.,\s%]+\))$/.test(c) ? c : fallback);
/** path data is limited to path commands and numbers */
const pathD = (d: string | undefined) => (d && /^[MLHVCSQTAZmlhvcsqtaz0-9eE.,\s+-]*$/.test(d) ? d : '');

function xf(s: Shape) {
  const cx = s.box.x + s.box.w / 2, cy = s.box.y + s.box.h / 2;
  const { tx, ty, sx, sy, rot } = s.xf;
  return `translate(${n(cx + tx)} ${n(cy + ty)}) rotate(${n(rot)}) scale(${n(sx)} ${n(sy)}) translate(${n(-cx)} ${n(-cy)})`;
}

function shapeSvg(s: Shape): string {
  const stroke = col(s.stroke, '#1A1A1A');
  const fill = col(s.fill, 'none');
  const common = `stroke="${stroke}" stroke-width="${n(s.width)}" fill="${fill}" opacity="${n(s.opacity)}" stroke-linecap="round" stroke-linejoin="round"`;
  const b = s.box;
  let el: string;
  if (s.kind === 'rect') el = `<rect x="${n(b.x)}" y="${n(b.y)}" width="${n(b.w)}" height="${n(b.h)}" rx="2" ${common}/>`;
  else if (s.kind === 'ellipse') el = `<ellipse cx="${n(b.x + b.w / 2)}" cy="${n(b.y + b.h / 2)}" rx="${n(b.w / 2)}" ry="${n(b.h / 2)}" ${common}/>`;
  else if (s.kind === 'stamp') {
    const d = motifPath((s.stamp || 'butti') as MotifShape, b.x + b.w / 2, b.y + b.h / 2, Math.min(b.w, b.h) / 2);
    el = `<path d="${esc(d)}" fill="${fill === 'none' ? stroke : fill}" opacity="${n(s.opacity)}"/>`;
  } else {
    const d = pathD(s.d);
    if (!d) return '';
    el = `<path d="${d}" ${common}/>`;
  }
  return `<g transform="${xf(s)}">${el}</g>`;
}

/** number of drawn shapes that would show on the model */
export const drawingCount = (v: SketchView | undefined) => (v ? v.layers.filter((l) => l.visible).reduce((a, l) => a + l.shapes.length, 0) : 0);

/** Transparent SVG of the view's visible drawing layers, or '' when nothing is drawn. */
export function drawingSvg(v: SketchView | undefined, px = 1024): string {
  if (!v || drawingCount(v) === 0) return '';
  const h = Math.round((px * ART_H) / ART_W);
  let defs = '';
  let body = '';
  v.layers.forEach((l, i) => {
    if (!l.visible || !l.shapes.length) return;
    let mask = '';
    if (l.erase.length) {
      const id = `m${i}`;
      defs += `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${ART_W}" height="${ART_H}"><rect x="0" y="0" width="${ART_W}" height="${ART_H}" fill="#fff"/>`
        + l.erase.map((e) => `<path d="${pathD(e.d)}" stroke="#000" stroke-width="${n(e.width)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`).join('')
        + '</mask>';
      mask = ` mask="url(#${id})"`;
    }
    body += `<g opacity="${n(l.opacity)}"${mask}>${l.shapes.map(shapeSvg).join('')}</g>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${h}" viewBox="0 0 ${ART_W} ${ART_H}">${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>`;
}

/**
 * Artboard ↔ body mapping used by the 3D projection: the croquis floor (y = 778) is the ground and the
 * waistline (y = 322) is the body's waist height, centre line x = 300.
 * Returns metres per artboard unit for a body with the given waist height.
 */
export const ART_FLOOR = 778;
export const ART_WAIST = 322;
export const artScale = (waistY: number) => waistY / (ART_FLOOR - ART_WAIST);
