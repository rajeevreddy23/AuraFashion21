/**
 * Fit map by body zone (the "fit map / ease map" overlays in CLO, VStitcher and Style3D).
 * Compares the garment circumference with the body circumference at each zone, lets stretch fabrics
 * absorb some negative ease, and estimates contact pressure. An estimate for design decisions, not FEA.
 */
import { Body, buildPieces, Design } from '../model';
import { round1 } from './geometry';
import { seamLengths } from './seams';

export type FitStatus = 'tight' | 'snug' | 'ideal' | 'loose';
export interface FitZone {
  id: 'bust' | 'waist' | 'hip' | 'armhole' | 'bicep';
  label: string;
  body: number;
  garment: number;
  ease: number; // garment − body, cm
  ideal: [number, number]; // recommended ease range, cm
  status: FitStatus;
  pressure: number; // kPa estimate (0 when there is positive ease)
  advice: string;
}

/** arm-root girth the armhole must clear, from the bicep (approximation matched to the fitted choli draft) */
export const bodyArmhole = (b: Body) => round1(b.bicep * 0.9 + 4);

export function fitMap(d: Design): FitZone[] {
  const { body: b, pattern: p } = d;
  const blouse = d.fabrics.blouse, skirt = d.fabrics.skirt;
  const pieces = buildPieces(d);
  const sk = pieces.find((x) => x.key === 'skirt')!.outline;
  const L = seamLengths(d);

  const qb = (b.bust + p.ease * 4) / 4;
  const qw = (b.waist + p.ease * 4) / 4;
  const garmentBust = qb * 4;
  const garmentWaist = qw * 4;
  // skirt width 20 cm below the waist (hip line), interpolated along the panel side
  const waistW = Math.abs(sk[1].x - sk[0].x);
  const hemW = Math.abs(sk[2].x - sk[sk.length - 1].x);
  const skLen = Math.abs(sk[2].y - sk[1].y) || 1;
  const pleats = Math.max(0, Math.min(4, Math.round(p.pleats ?? 0)));
  const pleatOut = pleats * 2 * Math.max(0.5, Math.min(6, p.pleatDepth ?? 2));
  const garmentHip = (waistW + (hemW - waistW) * Math.min(1, 20 / skLen)) * p.kaliCount - (pleatOut * p.kaliCount) * 0.3;
  const garmentArm = L.frontArmhole + L.backArmhole;
  const garmentBicep = b.bicep + 5;

  const zones: { id: FitZone['id']; label: string; body: number; garment: number; ideal: [number, number]; stretch: number; modulus: number }[] = [
    { id: 'bust', label: 'Bust', body: b.bust, garment: garmentBust, ideal: [2, 6], stretch: blouse.weftStretch, modulus: 0.6 + blouse.bending / 80 },
    { id: 'waist', label: 'Waist', body: b.waist, garment: garmentWaist, ideal: [1, 4], stretch: blouse.weftStretch, modulus: 0.6 + blouse.bending / 80 },
    { id: 'hip', label: 'Hip', body: b.hip, garment: garmentHip, ideal: [4, d.pattern.flare > 0.2 ? 400 : 12], stretch: skirt.weftStretch, modulus: 0.6 + skirt.bending / 80 },
    { id: 'armhole', label: 'Armhole', body: bodyArmhole(b), garment: garmentArm, ideal: [0.5, 5], stretch: blouse.warpStretch, modulus: 0.7 + blouse.bending / 70 },
    { id: 'bicep', label: 'Bicep', body: b.bicep, garment: garmentBicep, ideal: [3, 7], stretch: blouse.weftStretch, modulus: 0.6 + blouse.bending / 80 },
  ];

  return zones.map((z) => {
    const ease = round1(z.garment - z.body);
    // stretch fabric can take negative ease up to half its stretch without discomfort
    const give = (z.body * z.stretch) / 100 / 2;
    const strain = ease < 0 ? -ease / z.body : 0;
    const pressure = ease < 0 ? Math.round(strain * 100 * z.modulus * 4 * 10) / 10 : 0;
    let status: FitStatus;
    if (ease < -give) status = 'tight';
    else if (ease < z.ideal[0]) status = 'snug';
    else if (ease <= z.ideal[1]) status = 'ideal';
    else status = 'loose';
    const need = round1(z.ideal[0] - ease);
    const advice =
      status === 'tight' ? `Add ${need} cm at the ${z.label.toLowerCase()}` :
      status === 'snug' ? `Close fit; ${need} cm more ease would feel easier` :
      status === 'loose' ? `About ${round1(ease - z.ideal[1])} cm more room than needed` : 'Comfortable';
    return { id: z.id, label: z.label, body: round1(z.body), garment: round1(z.garment), ease, ideal: z.ideal, status, pressure, advice };
  });
}

export const FIT_COLORS: Record<FitStatus, string> = { tight: '#C62828', snug: '#E8A33D', ideal: '#2E7D32', loose: '#1E6FA8' };
