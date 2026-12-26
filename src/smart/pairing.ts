/** "Complete the look": a stylist's advice for a piece, from its colour family and kind, and other pieces that go with it. */
import { byRank } from './rank';
import type { Product } from '@/data/mock';
import { Family, familyOf, GOES_WITH } from './colour';

export interface Pairing { icon: string; title: string; text: string }
const METAL: Record<Family, string> = {
  red: 'antique gold', pink: 'rose gold or pearls', orange: 'matte gold', yellow: 'oxidised silver', green: 'kundan or gold', blue: 'silver or diamonds',
  purple: 'antique gold', brown: 'brass or copper', black: 'silver or crystal', white: 'emerald and gold, or pearls', metallic: 'diamonds or crystal', multi: 'one plain metal',
};
export function pairingFor(p: Pick<Product, 'category' | 'color' | 'tags' | 'fabric'>): Pairing[] {
  const f = familyOf(p.color);
  const heavy = p.tags.some((t) => /zardozi|sequin|crystal|bridal|mirror|zari/i.test(t));
  const western = ['Co-ords', 'Pant Sets', 'Crop Tops', 'Bodycon', 'Jumpsuits', 'Dresses', 'Festival Sets', 'Grunge Layers', 'Dark Academia', 'Streetwear', 'Winter Wear'].includes(p.category);
  if (p.category === 'Activewear') return [
    { icon: 'directions_run', title: 'Shoes', text: 'Clean trainers, white or in the colour of the seams.' }, { icon: 'backpack', title: 'Bag', text: 'A small belt bag keeps the line of the set.' }, { icon: 'face', title: 'Hair', text: 'High ponytail or a slick bun.' }];
  if (western) {
    const boots = /Grunge|Academia/.test(p.category);
    return [
      { icon: 'diamond', title: 'Jewellery', text: heavy ? 'Small hoops only. The outfit is already loud.' : `Layered chains or hoops in ${METAL[f]}.` },
      { icon: 'styler', title: 'Shoes', text: p.category === 'Dark Academia' ? 'Brown loafers with socks or tights.' : boots ? 'Chunky black boots.' : p.category === 'Bodycon' ? 'Strappy heels in a matching metal.' : 'Platform trainers, or boots after dark.' },
      { icon: 'shopping_bag', title: 'Bag', text: boots ? 'A worn leather satchel.' : heavy ? 'A tiny plain clutch.' : 'A short shoulder bag in black or silver.' }];
  }
  return [
    { icon: 'diamond', title: 'Jewellery', text: heavy ? `One statement in ${METAL[f]}: earrings or a necklace, not both.` : `A choker with matching earrings in ${METAL[f]}.` },
    { icon: 'styler', title: 'Footwear', text: p.category === 'Sarees' ? 'Block heels. Put them on before draping so the hem sits right.' : p.category === 'Kurtis' || p.category === 'Salwar' ? 'Juttis or kolhapuris.' : 'Embellished heels or juttis, hemmed to that height.' },
    { icon: 'face', title: 'Hair', text: heavy ? 'A low bun, with flowers for a day function.' : 'Soft waves or a loose braid.' },
    { icon: 'shopping_bag', title: 'Bag', text: `A potli or box clutch in ${METAL[f]}.` }];
}

/** Pieces that share an occasion, in a colour that sits well beside this one. */
export function goesWith(p: Product, list: Product[], n = 10): Product[] {
  const f = familyOf(p.color), ok = GOES_WITH[f];
  return list.filter((x) => x.id !== p.id).map((x) => {
    const g = familyOf(x.color);
    const colour = ok.includes(g) ? 3 - ok.indexOf(g) * 0.5 : g === f ? 1 : 0;
    return { x, s: colour ? colour + (x.category === p.category ? 1 : 0) + x.tags.filter((t) => p.tags.includes(t)).length * 0.6 : 0 };
  }).filter((a) => a.s > 0).sort((a, b) => b.s - a.s || byRank(a.x, b.x)).slice(0, n).map((a) => a.x);
}
