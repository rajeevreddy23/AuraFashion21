/**
 * Layering: build one 3D look from pieces of different designs — the top (blouse) from one, the bottom
 * (skirt, saree drape or gown skirt) from another and the dupatta from a third — so they are simulated
 * together on one avatar, with the dupatta lying over the blouse.
 */
import type { Design, Pattern } from './model';

const TOP_KEYS: (keyof Pattern)[] = ['blouseLength', 'neckDepthFront', 'neckDepthBack', 'sleeveLength', 'ease', 'armholeEase', 'dartIntake', 'dartLength'];
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

export interface LayerPick { top: Design; bottom: Design; drape: Design | null }

export function composeLook({ top, bottom, drape }: LayerPick, hide: string[] = []): Design {
  const look = clone(bottom);
  if (look.type === 'blouse') { look.type = 'lehenga'; look.pattern.skirtLength = look.pattern.skirtLength || 105; }
  look.fabrics.blouse = clone(top.fabrics.blouse);
  for (const k of TOP_KEYS) if (top.pattern[k] !== undefined) (look.pattern as unknown as Record<string, number>)[k] = top.pattern[k] as number;
  look.construction = top.construction ? clone(top.construction) : look.construction;
  const acc = [...(top.accessories ?? []).filter((a) => a.kind === 'buttons' || a.kind === 'back-dori' || a.kind === 'necklace'), ...(bottom.accessories ?? []).filter((a) => a.kind === 'waist-chain')];
  if (drape) {
    look.fabrics.dupatta = clone(drape.fabrics.dupatta);
    // on a saree the drape is the saree's own pallu, so it keeps the saree's length; otherwise a dupatta length
    if (look.type !== 'saree') {
      look.pattern.dupattaLength = drape.type === 'saree' ? 240 : drape.pattern.dupattaLength;
      look.pattern.dupattaWidth = drape.pattern.dupattaWidth;
    }
    acc.push(...(drape.accessories ?? []).filter((a) => a.kind === 'latkan'));
  }
  look.accessories = acc;
  look.hidden = [...new Set([...(drape ? [] : ['dupatta']), ...hide])];
  look.name = `Look · ${top.name.split(' ').slice(0, 2).join(' ')} + ${bottom.name.split(' ').slice(0, 2).join(' ')}`;
  return look;
}
