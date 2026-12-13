import { Design, Fabric, FabricSlot, FABRIC_PRESETS } from './model';
import { fabricConsumption } from './techpack';

/**
 * Environmental impact estimate for a design, from the fabric it really uses.
 * Factors are rough cradle-to-gate averages per kg of finished fabric from public LCA summaries;
 * they show the order of size and which fabric matters most, not a certified footprint.
 */
export type Fibre = 'silk' | 'cotton' | 'linen' | 'wool' | 'polyester' | 'nylon' | 'viscose' | 'leather' | 'metallic';
export const FIBRES: Record<Fibre, { label: string; co2: number; water: number; care: string; biodegradable: boolean }> = {
  silk: { label: 'Silk', co2: 28, water: 3500, care: 'Dry clean or gentle cold hand wash, dry in shade, store wrapped in muslin.', biodegradable: true },
  cotton: { label: 'Cotton', co2: 6, water: 9000, care: 'Cold machine wash with darks or lights, line dry, warm iron.', biodegradable: true },
  linen: { label: 'Linen', co2: 3, water: 650, care: 'Cold gentle wash, line dry, iron while slightly damp.', biodegradable: true },
  wool: { label: 'Wool', co2: 20, water: 500, care: 'Dry clean or wool cycle, dry flat, brush and air between wears.', biodegradable: true },
  polyester: { label: 'Polyester', co2: 6, water: 70, care: 'Cool wash inside out, low iron, wash in a microfibre bag.', biodegradable: false },
  nylon: { label: 'Nylon', co2: 7.5, water: 70, care: 'Hand wash cold, never tumble dry, keep away from heat.', biodegradable: false },
  viscose: { label: 'Viscose / crepe', co2: 4, water: 600, care: 'Hand wash cold, roll in a towel, dry flat, cool iron.', biodegradable: true },
  leather: { label: 'Leather', co2: 17, water: 1700, care: 'Wipe only, condition twice a year, store on a padded hanger.', biodegradable: false },
  metallic: { label: 'Metallic zari / tissue', co2: 9, water: 300, care: 'Dry clean only, fold with tissue so the zari does not crack.', biodegradable: false },
};

export function fibreOf(f: Fabric): Fibre {
  const n = f.name.toLowerCase();
  if (/leather/.test(n)) return 'leather';
  if (/tissue|zari/.test(n)) return 'metallic';
  if (/polyester|blend/.test(n)) return 'polyester';
  if (/tulle|net|lace/.test(n)) return 'nylon';
  if (/wool|merino/.test(n)) return 'wool';
  if (/linen/.test(n)) return 'linen';
  if (/crepe|georgette/.test(n)) return 'viscose';
  if (/silk|satin|brocade|katan|kanchi|velvet|chiffon|organza/.test(n)) return 'silk';
  return 'cotton';
}

export interface SlotImpact { slot: FabricSlot; fabric: string; fibre: Fibre; kg: number; co2: number; water: number }
export interface Impact { slots: SlotImpact[]; kg: number; co2: number; water: number; grade: 'A' | 'B' | 'C' | 'D' | 'E'; recyclablePct: number }

export function impactOf(d: Design): Impact {
  const slots = fabricConsumption(d).map((c) => {
    const f = d.fabrics[c.slot];
    const fibre = fibreOf(f);
    const kg = (c.metres * (c.width / 100) * f.gsm) / 1000;
    return { slot: c.slot, fabric: f.name, fibre, kg, co2: kg * FIBRES[fibre].co2, water: kg * FIBRES[fibre].water };
  });
  const kg = slots.reduce((n, s) => n + s.kg, 0);
  const co2 = slots.reduce((n, s) => n + s.co2, 0);
  const water = slots.reduce((n, s) => n + s.water, 0);
  const grade = co2 < 5 ? 'A' : co2 < 10 ? 'B' : co2 < 20 ? 'C' : co2 < 40 ? 'D' : 'E';
  const bio = slots.filter((s) => FIBRES[s.fibre].biodegradable).reduce((n, s) => n + s.kg, 0);
  return { slots, kg, co2, water, grade, recyclablePct: kg ? Math.round((bio / kg) * 100) : 0 };
}

/** Lower-carbon fabric with a similar weight (±45% gsm) for a slot, or undefined if the current one is already the best fit. */
export function greenerSwap(f: Fabric): Fabric | undefined {
  const now = FIBRES[fibreOf(f)].co2;
  const cands = FABRIC_PRESETS.filter((p) => p.name !== f.name && Math.abs(p.gsm - f.gsm) <= f.gsm * 0.45 && FIBRES[fibreOf(p)].co2 < now * 0.8);
  cands.sort((a, b) => FIBRES[fibreOf(a)].co2 - FIBRES[fibreOf(b)].co2 || Math.abs(a.gsm - f.gsm) - Math.abs(b.gsm - f.gsm));
  return cands[0];
}
