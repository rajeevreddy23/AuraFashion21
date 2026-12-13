/**
 * Collection planner: turn several designs into a production line — per style cost, retail, units by size,
 * and the totals a brand plans a season with (investment, revenue, margin, fabric to buy, carbon).
 */
import type { Design } from './model';
import { bom, costSheet, fabricConsumption } from './techpack';
import { impactOf } from './impact';

export const SIZE_CURVES: Record<string, { label: string; ratio: Record<string, number> }> = {
  core: { label: 'Core (S–XL)', ratio: { XS: 0, S: 2, M: 3, L: 3, XL: 2, XXL: 0 } },
  full: { label: 'Full (XS–XXL)', ratio: { XS: 1, S: 2, M: 3, L: 3, XL: 2, XXL: 1 } },
  bridal: { label: 'Made to measure', ratio: { XS: 0, S: 0, M: 1, L: 0, XL: 0, XXL: 0 } },
};

export interface StyleLine {
  design: Design;
  units: number;
  bySize: Record<string, number>;
  unitCost: number;
  retail: number;
  metres: number; // per piece, all fabrics
  co2: number; // per piece, kg
  grade: string;
}
export interface CollectionPlan {
  lines: StyleLine[];
  units: number;
  investment: number;
  revenue: number;
  profit: number;
  marginPct: number;
  co2: number;
  buy: { fabric: string; sku: string; metres: number }[];
}

export function splitUnits(units: number, curve: keyof typeof SIZE_CURVES) {
  const r = SIZE_CURVES[curve].ratio;
  const sum = Object.values(r).reduce((a, b) => a + b, 0) || 1;
  const out: Record<string, number> = {};
  let left = units;
  const keys = Object.keys(r).filter((k) => r[k] > 0);
  keys.forEach((k, i) => { const n = i === keys.length - 1 ? left : Math.round((units * r[k]) / sum); out[k] = n; left -= n; });
  return out;
}

export function planCollection(designs: Design[], unitsPer: Record<string, number>, curve: keyof typeof SIZE_CURVES, marginPct: number): CollectionPlan {
  const buy = new Map<string, { fabric: string; sku: string; metres: number }>();
  const lines = designs.map((d) => {
    const units = Math.max(0, unitsPer[d.id] ?? 10);
    const cs = costSheet(bom(d), d, 180, marginPct);
    const cons = fabricConsumption(d);
    for (const c of cons) {
      const k = c.sku;
      const e = buy.get(k) ?? { fabric: c.fabric, sku: c.sku, metres: 0 };
      e.metres += c.metres * units;
      buy.set(k, e);
    }
    const imp = impactOf(d);
    return { design: d, units, bySize: splitUnits(units, curve), unitCost: cs.total, retail: cs.suggestedRetail, metres: cons.reduce((s, c) => s + c.metres, 0), co2: imp.co2, grade: imp.grade };
  });
  const units = lines.reduce((s, l) => s + l.units, 0);
  const investment = lines.reduce((s, l) => s + l.units * l.unitCost, 0);
  const revenue = Math.round(lines.reduce((s, l) => s + (l.units * l.retail) / 1.18, 0)); // net of GST
  const profit = revenue - investment;
  return {
    lines, units, investment, revenue, profit,
    marginPct: revenue ? Math.round((profit / revenue) * 100) : 0,
    co2: Math.round(lines.reduce((s, l) => s + l.units * l.co2, 0)),
    buy: [...buy.values()].map((b) => ({ ...b, metres: Math.ceil(b.metres) })).sort((a, b) => b.metres - a.metres),
  };
}
