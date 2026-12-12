/**
 * Seam walking (the "walk & compare" check in pattern CAD): measures each pair of seams that are sewn
 * together and flags pairs whose lengths do not match, plus the sleeve-cap ease against the armhole.
 */
import { buildPieces, Design, Piece } from '../model';
import { polyLen, round1, span, spanLen } from './geometry';

export type SeamStatus = 'ok' | 'warn' | 'bad';
export interface SeamCheck {
  id: string;
  label: string;
  a: { name: string; cm: number };
  b: { name: string; cm: number };
  diff: number; // a - b, cm
  target: string; // what a good result looks like
  status: SeamStatus;
  fix: string;
}

/*
 * Vertex layout of the outlines built in model.ts (each quad() curve adds 10 points):
 *  front:  0 neck-centre · 10 neck/shoulder · 11 shoulder tip · 21 underarm · 22 side waist · (dart) · last centre waist
 *  back:   0 neck-centre · 10 neck/shoulder · 11 shoulder tip · 21 underarm · 22 side waist · 23 centre waist
 *  sleeve: 0 cap start · 10 cap end · 11, 12 hem
 *  skirt:  0 waist left · 1 waist right · 2 hem right · 12 hem left
 */
export const IDX = { neckShoulder: 10, shoulderTip: 11, underarm: 21, sideWaist: 22, capEnd: 10 } as const;

const piece = (ps: Piece[], k: Piece['key']) => ps.find((p) => p.key === k)!;

function grade(diff: number, okTol: number, warnTol: number): SeamStatus {
  const a = Math.abs(diff);
  return a <= okTol ? 'ok' : a <= warnTol ? 'warn' : 'bad';
}

export function seamLengths(d: Design) {
  const ps = buildPieces(d);
  const f = piece(ps, 'front').outline, b = piece(ps, 'back').outline, s = piece(ps, 'sleeve').outline, k = piece(ps, 'skirt').outline;
  return {
    frontShoulder: spanLen(f, IDX.neckShoulder, IDX.shoulderTip),
    backShoulder: spanLen(b, IDX.neckShoulder, IDX.shoulderTip),
    frontArmhole: spanLen(f, IDX.shoulderTip, IDX.underarm),
    backArmhole: spanLen(b, IDX.shoulderTip, IDX.underarm),
    frontSide: spanLen(f, IDX.underarm, IDX.sideWaist),
    backSide: spanLen(b, IDX.underarm, IDX.sideWaist),
    sleeveCap: polyLen(span(s, 0, IDX.capEnd)),
    skirtWaistPanel: Math.hypot(k[1].x - k[0].x, k[1].y - k[0].y),
    skirtSideL: Math.hypot(k[k.length - 1].x - k[0].x, k[k.length - 1].y - k[0].y),
    skirtSideR: Math.hypot(k[2].x - k[1].x, k[2].y - k[1].y),
  };
}

export function checkSeams(d: Design): SeamCheck[] {
  const L = seamLengths(d);
  const p = d.pattern;
  const out: SeamCheck[] = [];
  const pair = (id: string, label: string, an: string, a: number, bn: string, b: number, okTol: number, warnTol: number, target: string, fixFn: (diff: number) => string) => {
    const diff = round1(a - b);
    const status = grade(diff, okTol, warnTol);
    out.push({ id, label, a: { name: an, cm: round1(a) }, b: { name: bn, cm: round1(b) }, diff, target, status, fix: status === 'ok' ? 'Matches' : fixFn(diff) });
  };

  // back shoulder is normally 0–0.6 cm longer and eased in; compare against that allowance
  pair('shoulder', 'Shoulder seam', 'Front', L.frontShoulder, 'Back', L.backShoulder, 0.6, 1.2, 'Back up to 0.6 cm longer (eased)',
    (x) => (x > 0 ? `Front is ${x} cm longer: lower the front shoulder tip or lengthen the back` : `Back is ${-x} cm longer: ease it in or shorten the back shoulder`));
  {
    // a fitted choli front side is up to 1.2 cm longer than the back and is eased in under the bust
    const a = L.frontSide, b = L.backSide, diff = round1(a - b);
    const status: SeamStatus = diff >= -0.4 && diff <= 1.2 ? 'ok' : diff >= -1 && diff <= 2 ? 'warn' : 'bad';
    out.push({ id: 'side', label: 'Side seam', a: { name: 'Front', cm: round1(a) }, b: { name: 'Back', cm: round1(b) }, diff, target: 'Front 0 to 1.2 cm longer (eased under the bust)', status,
      fix: status === 'ok' ? 'Matches' : diff > 0 ? `Front is ${diff} cm longer: add a side dart or shorten the front side` : `Back is ${-diff} cm longer: true the back hem` });
  }

  // sleeve-cap ease: cap length minus total armhole; set-in sleeves want about 1–4 cm
  const arm = L.frontArmhole + L.backArmhole;
  const ease = round1(L.sleeveCap - arm);
  const capStatus: SeamStatus = ease >= 1 && ease <= 4 ? 'ok' : ease >= 0 && ease <= 8 ? 'warn' : 'bad';
  out.push({
    id: 'cap', label: 'Sleeve cap ease', a: { name: 'Sleeve cap', cm: round1(L.sleeveCap) }, b: { name: 'Armhole (front + back)', cm: round1(arm) },
    diff: ease, target: '1 to 4 cm of cap ease', status: capStatus,
    fix: capStatus === 'ok' ? 'Good cap ease' : ease < 1 ? `Cap is short by ${round1(1 - ease)} cm: raise the cap or widen the bicep` : `Cap has ${ease} cm ease: lower the cap height or add armhole ease`,
  });

  pair('skirtSides', 'Kali side seams', 'Left', L.skirtSideL, 'Right', L.skirtSideR, 0.3, 0.8, 'Equal', (x) => `Panels differ by ${Math.abs(x)} cm: true the panel`);

  // sewn skirt waist (all kalis minus pleat intake) against the waistband (body waist + 2 cm)
  const pleats = Math.max(0, Math.min(4, Math.round(p.pleats ?? 0)));
  const depth = Math.max(0.5, Math.min(6, p.pleatDepth ?? 2));
  const sewnWaist = (L.skirtWaistPanel - pleats * 2 * depth) * p.kaliCount;
  pair('waistband', 'Skirt waist to waistband', 'Skirt (sewn)', sewnWaist, 'Waistband', d.body.waist + 2, 0.5, 1.5, 'Equal within 0.5 cm',
    (x) => `Skirt waist is ${Math.abs(x)} cm ${x > 0 ? 'bigger' : 'smaller'}: ${x > 0 ? 'add a pleat or deepen pleats' : 'reduce pleat depth'}`);
  return out;
}

export const seamScore = (c: SeamCheck[]) => Math.round((c.filter((x) => x.status === 'ok').length / Math.max(1, c.length)) * 100);
