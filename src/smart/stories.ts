/** Shoppable stories, put together from what is really in the shop. A slide whose piece is not on sale is left out. */
import { useMemo } from 'react';
import { GENZ } from '@/theme';
import { Product } from '@/data/mock';
import { CUTS } from '@/data/images.cut';
import { rupee } from '@/config/pricing';
import { useApp } from '@/store/useApp';

export type Layout = 'full' | 'arch' | 'pinned' | 'closeup' | 'words';
export interface Slide { layout: Layout; img?: string; ratio?: number; bg: string; ink?: string; title: string; text?: string; product?: Product; cta?: { label: string; href: string } }
export interface Story { id: string; name: string; cover: string; bg: string; slides: Slide[] }

const POP = ['#C8F53B', '#FFB3C7', '#9ED8FF', '#FFD95A', '#CDBBFF', '#FFB48A'];

export function useStories(): Story[] {
  const products = useApp((s) => s.products);
  const tryFrom = useApp((s) => s.prices.quick.price);
  return useMemo(() => {
    const by = (id: string) => products.find((p) => p.id === id);
    const slide = (id: string, s: Omit<Slide, 'product' | 'img'> & { img?: string }): Slide[] => { const product = by(id); return product ? [{ img: product.image, ...s, product }] : []; };
    const out: Story[] = [];
    const add = (id: string, name: string, cover: string, bg: string, slides: Slide[]) => { if (slides.length > 1) out.push({ id, name, cover, bg, slides }); };
    const RUF = { rf001: ['ruffle-lilac', '#6B5583'], rf002: ['ruffle-champagne', '#6E4A3E'], rf003: ['ruffle-ivory', '#5D5446'], rf004: ['ruffle-blue', '#3E5870'] } as const;

    if (!GENZ) {
      add('festive', 'Festive', 'emerald-zardozi-front', '#0D3A30', [
        ...slide('sr001', { layout: 'full', ratio: 1.939, bg: '#0D3A30', title: 'Emerald, for the evening', text: 'Hand-set zardozi on georgette that moves with you.' }),
        ...slide('sr001', { layout: 'closeup', img: 'emerald-zardozi-pallu', ratio: 1.934, bg: '#0D3A30', title: 'Look at the pallu' }),
        ...slide('sr004', { layout: 'arch', img: 'purple-silk-front', ratio: 2.433, bg: '#371044', title: 'Royal purple silk', text: 'Zari from hem to shoulder.' }),
        ...slide('sr003', { layout: 'full', ratio: 2.346, bg: '#5E352F', title: 'Rose gold tissue', text: 'It catches every lamp in the room.' }),
        ...slide('sr002', { layout: 'arch', img: 'black-sequin-front', ratio: 2.346, bg: '#1A191E', title: 'Black, after dark', text: 'Silver sequin checks.' }),
      ]);
      add('blossom', 'Blossom', 'blossom-aur-002', '#7A1430', [
        ...slide('aur002', { layout: 'full', ratio: 1.25, bg: '#4A2230', title: 'The Blossom Collection', text: 'Sheer organza, embroidered flower by flower.' }),
        ...slide('aur002', { layout: 'closeup', ratio: 1.25, bg: '#4A2230', title: 'Every petal is stitched' }),
        ...slide('aur005', { layout: 'full', ratio: 1.25, bg: '#443257', title: 'Lavender, for a day function' }),
        ...slide('aur001', { layout: 'full', ratio: 1.25, bg: '#4F0D20', title: 'Maroon, for the wedding itself' }),
        ...slide('aur010', { layout: 'full', ratio: 1.25, bg: '#0B3B2F', title: 'Emerald, for the reception' }),
      ]);
      add('howto', 'Try it on', 'rosegold-crystal-front', '#2A1016', [
        { layout: 'words', bg: '#4A1520', ink: '#F7E3C3', title: 'See it on you first.', text: `Add one photo and any outfit appears on you, from ${rupee(tryFrom)}. You pay only when the picture is ready.` },
        { layout: 'words', bg: '#F1E4D3', ink: '#3A1018', title: 'Saw it somewhere else?', text: 'Paste a link or a screenshot from any shop and try that too.', cta: { label: 'Paste a link', href: '/tryon/share' } },
        { layout: 'words', bg: '#0D3A30', ink: '#F0DDB4', title: 'Or have it made.', text: 'Design it, get quotes from boutiques, and your money is held until you approve each step.', cta: { label: 'Get it stitched', href: '/custom/request' } },
      ]);
      add('silk', 'Purple silk', 'purple-silk-front', '#371044', [
        ...slide('sr004', { layout: 'arch', img: 'purple-silk-front', ratio: 2.433, bg: '#371044', title: 'One saree, three looks', text: 'How we would wear the royal purple.' }),
        { layout: 'words', bg: '#5B2A6B', ink: '#F4DFB0', title: 'For the ceremony', text: 'Temple gold, a low bun with jasmine, and pleats pinned high.' },
        { layout: 'words', bg: '#E9DCEB', ink: '#371044', title: 'For the dinner', text: 'A plain black blouse, one pair of big earrings, and nothing at the neck.' },
        ...slide('sr004', { layout: 'closeup', img: 'purple-silk-pallu', ratio: 2.423, bg: '#371044', title: 'For the photographs', text: 'Let the pallu fall open. That is where the zari is.' }),
      ]);
    } else {
      const drop = products.filter((p) => p.image in CUTS && p.collection === 'genz');
      const some = (cat: string, n: number) => drop.filter((p) => p.category === cat).slice(0, n);
      const pin = (p: Product, i: number, title: string, text?: string): Slide => ({ layout: 'pinned', img: p.image, bg: POP[i % POP.length], title, text, product: p });
      const fest = some('Festival Sets', 4), co = drop.filter((p) => p.category === 'Co-ords').slice(1, 5), acad = some('Dark Academia', 3), body = some('Bodycon', 4), gr = some('Grunge Layers', 3);
      const seam = (p: Product | undefined): Slide[] => { const d = p?.gallery?.find((g) => /detail1$/.test(g)); return p && d ? [{ layout: 'closeup', img: d, ratio: 0.75, bg: '#14141F', title: 'Zoom in', text: p.fabric, product: p }] : []; };
      add('fest', 'Fest fits', fest[0]?.image, POP[1], [...fest.slice(0, 2).map((p, i) => pin(p, i + 1, i ? 'Pockets for everything' : 'Main stage energy')), ...seam(fest[1]), ...fest.slice(2).map((p, i) => pin(p, i + 3, i ? 'Dance-proof' : 'Encore'))]);
      add('coord', 'Co-ords', co[0]?.image, POP[3], [...co.slice(0, 2).map((p, i) => pin(p, i + 3, i ? 'Done in one' : 'Zero effort, full fit')), ...seam(co[0]), ...co.slice(2).map((p, i) => pin(p, i + 5, i ? 'Repeat it, we would' : 'Wear it split too'))]);
      add('night', 'Night out', body[0]?.image, POP[4], [...body.map((p, i) => pin(p, i + 4, ['Going out out', 'Best seat at the table', 'Late, but look at you', 'One more song'][i])), ...seam(body[1])]);
      add('ruffle', 'Ruffles', 'ruffle-lilac-front', '#6B5583', (Object.keys(RUF) as (keyof typeof RUF)[]).flatMap((id, i) => slide(id, { layout: 'full', img: `${RUF[id][0]}-front`, ratio: 2.346, bg: RUF[id][1], title: ['Your first saree', 'Champagne, obviously', 'Pearl girl', 'Sky’s out'][i], text: i ? undefined : 'Ruffles do the drama. You just walk.' })));
      add('acad', 'Library', acad[0]?.image, '#D9C4A0', [...acad.map((p, i) => ({ ...pin(p, 0, ['Late for lecture', 'Main character, chapter one', 'Rain on the window'][i]), bg: ['#D9C4A0', '#C9A58A', '#B9C2A2'][i] })), ...seam(acad[1])]);
      add('layers', 'Layers', gr[0]?.image, POP[2], [...gr.map((p, i) => pin(p, i + 2, ['Thrifted? No.', 'Front row, sweaty', 'Borrowed from nobody'][i])), ...seam(gr[1])]);
      add('howto', 'Try it on', drop[0]?.image, POP[0], [
        { layout: 'words', bg: '#5B2EFF', ink: '#C8F53B', title: 'Try it on your own pic.', text: `From ${rupee(tryFrom)}. You only pay if it works.` },
        { layout: 'words', bg: '#C8F53B', ink: '#14141F', title: 'Works with any link.', text: 'Screenshot it, paste it, wear it.', cta: { label: 'Paste a link', href: '/tryon/share' } },
        { layout: 'words', bg: '#FFB3C7', ink: '#14141F', title: 'Can’t find it? Draw it.', text: 'A real boutique stitches your sketch.', cta: { label: 'Start drawing', href: '/(tabs)/design' } },
      ]);
    }
    return out;
  }, [products, tryFrom]);
}
