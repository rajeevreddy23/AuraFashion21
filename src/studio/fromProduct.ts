import type { Product, Variant } from '@/data/mock';
import { useApp } from '@/store/useApp';
import type { GarmentType } from './model';

const TYPE: Record<string, GarmentType> = { Lehenga: 'lehenga', Sarees: 'saree', Blouses: 'blouse', Gowns: 'gown', Anarkali: 'gown', Kurtis: 'gown' };

/** Start a studio design from a shop dress + chosen variant (for adding small designs / custom stitching). */
export function customiseProduct(p: Product, v: Variant): boolean {
  const s = useApp.getState();
  const existing = s.designs.find((d) => d.sourceProductId === p.id && d.name.endsWith(v.name));
  if (existing) {
    s.setActiveDesign(existing.id);
    return true;
  }
  const id = s.createDesign(TYPE[p.category] ?? 'lehenga', `${p.title} — ${v.name}`, (d) => {
    d.sourceProductId = p.id;
    d.fabrics.skirt.color = v.color;
    d.fabrics.blouse.color = v.color;
    d.body = { ...d.body, ...s.measurements };
  });
  return !!id;
}
