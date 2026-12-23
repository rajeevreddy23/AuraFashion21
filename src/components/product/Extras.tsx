/**
 * Product page extras: a service strip (what every order comes with) and two shoppable rails,
 * "More from this atelier" and "You may also like". Classic: hairline couture; Gen-Z: pastel stickers.
 */
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { BW, colors, EDGE, fonts, GENZ, pal, sticker } from '@/theme';
import { Row } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { PressScale } from '@/components/anim';
import { Photo } from '@/components/Photo';
import { ProductArt } from '@/components/shop';
import { useApp } from '@/store/useApp';
import { inMode, Product } from '@/data/mock';
import { rupee } from '@/config/pricing';
import { priceText } from '@/data/price';
import { IMAGES } from '@/data/images';

const INK = colors.onSurface;
const hasPhoto = (p: Product) => !!IMAGES[p.image] || /^(https?:|file:|data:)/.test(p.image);

const SERVICES = [
  { i: 'checkroom', t: 'Try it first', z: 'try it first', s: 'On your photo' },
  { i: 'straighten', t: 'Made to measure', z: 'your size', s: 'Stitched to fit' },
  { i: 'account_balance', t: 'Escrow held', z: 'escrow safe', s: 'Paid in stages' },
  { i: 'verified', t: 'Verified atelier', z: 'real boutique', s: 'Checked seller' },
];

export function ServiceStrip() {
  const tint = [pal.bubble, pal.butter, pal.mint, pal.sky];
  return (
    <View style={[s.strip, GENZ ? null : s.stripC]}>
      {SERVICES.map((x, k) => (
        <View key={x.t} style={{ width: '50%', padding: GENZ ? 4 : 0 }}>
          <Row gap={10} style={GENZ ? [s.zItem, sticker(2), { backgroundColor: tint[k] }] : [s.cItem, k % 2 === 1 && { borderLeftWidth: 1, borderLeftColor: colors.hairline }, k > 1 && { borderTopWidth: 1, borderTopColor: colors.hairline }]}>
            <View style={GENZ ? s.zIc : s.cIc}><Icon name={x.i} size={17} color={GENZ ? INK : colors.gold} /></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={GENZ ? s.zT : s.cT} numberOfLines={1}>{GENZ ? x.z : x.t}</Text>
              <Text style={s.sub} numberOfLines={1}>{x.s}</Text>
            </View>
          </Row>
        </View>
      ))}
    </View>
  );
}

function Rail({ title, kicker, items }: { title: string; kicker: string; items: Product[] }) {
  if (!items.length) return null;
  return (
    <View style={{ marginTop: 18 }}>
      <Text style={GENZ ? s.zKick : s.cKick}>{kicker}</Text>
      <Text style={GENZ ? s.zH : s.cH}>{title}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingVertical: 12, paddingRight: 8 }}>
        {items.map((p) => (
          <PressScale key={p.id} onPress={() => router.push(`/product/${p.id}`)} accessibilityRole="link" accessibilityLabel={`${p.title}, ${priceText(p)}`}>
            <View style={[{ width: 136 }, GENZ && [s.zCard, sticker(3)]]}>
              <Photo src={p.image} label={p.title} art={hasPhoto(p) ? undefined : <ProductArt p={p} />} style={[{ width: GENZ ? 120 : 136, height: GENZ ? 156 : 180 }, GENZ ? { borderRadius: 12 } : { borderRadius: 2 }]} />
              <Text style={GENZ ? s.zCardT : s.cCardT} numberOfLines={1}>{GENZ ? p.title.toLowerCase() : p.title}</Text>
              <Row gap={6}>
                <Text style={GENZ ? s.zCardP : s.cCardP}>{priceText(p)}</Text>
                {p.mrp ? <Text style={s.mrp}>{rupee(p.mrp)}</Text> : null}
              </Row>
            </View>
          </PressScale>
        ))}
      </ScrollView>
    </View>
  );
}

/** "More from this atelier" + "You may also like" (same category, other boutiques), photographed pieces first. */
export function ProductRails({ p }: { p: Product }) {
  const all = useApp((st) => st.products);
  const { same, like } = useMemo(() => {
    const pool = all.filter((x) => x.id !== p.id && inMode(x, GENZ));
    const rank = (xs: Product[]) => [...xs].sort((a, b) => Number(hasPhoto(b)) - Number(hasPhoto(a)));
    const same = rank(pool.filter((x) => x.boutiqueId === p.boutiqueId)).slice(0, 10);
    const like = rank(pool.filter((x) => x.boutiqueId !== p.boutiqueId && x.category === p.category)).slice(0, 10);
    return { same, like };
  }, [all, p]);
  return (
    <>
      <Rail kicker={GENZ ? 'SAME BOUTIQUE ✦' : 'THE ATELIER'} title={GENZ ? `more from ${p.boutique.toLowerCase()}` : `More from ${p.boutique}`} items={same} />
      <Rail kicker={GENZ ? 'YOU MIGHT VIBE WITH' : 'CURATED FOR YOU'} title={GENZ ? 'you may also like' : 'You may also like'} items={like} />
    </>
  );
}

const s = StyleSheet.create({
  strip: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 },
  stripC: { borderWidth: 1, borderColor: colors.hairline, backgroundColor: '#fff' },
  cItem: { padding: 12, alignItems: 'center' },
  cIc: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceLow, alignItems: 'center', justifyContent: 'center' },
  cT: { fontFamily: fonts.headSemi, fontSize: 13, color: INK },
  zItem: { padding: 10, alignItems: 'center', borderRadius: 14, borderWidth: BW, borderColor: EDGE },
  zIc: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#fff', borderWidth: 2, borderColor: INK, alignItems: 'center', justifyContent: 'center' },
  zT: { fontFamily: fonts.headExtra, fontSize: 13, color: INK },
  sub: { fontFamily: fonts.body, fontSize: 11.5, color: colors.onSurfaceVariant },
  cKick: { fontFamily: fonts.bodySemi, fontSize: 10.5, letterSpacing: 1.8, color: colors.gold },
  cH: { fontFamily: fonts.serif, fontSize: 24, color: INK, marginTop: 2 },
  zKick: { fontFamily: fonts.headExtra, fontSize: 11.5, letterSpacing: 1, color: '#C2257A' },
  zH: { fontFamily: fonts.display, fontSize: 22, color: INK, letterSpacing: -0.6 },
  cCardT: { fontFamily: fonts.headSemi, fontSize: 13, color: INK, marginTop: 8 },
  cCardP: { fontFamily: fonts.body, fontSize: 12.5, color: INK },
  zCard: { backgroundColor: '#fff', borderWidth: 2, borderColor: INK, borderRadius: 16, padding: 8 },
  zCardT: { fontFamily: fonts.headExtra, fontSize: 13, color: INK, marginTop: 6 },
  zCardP: { fontFamily: fonts.bodySemi, fontSize: 12.5, color: '#C2257A' },
  mrp: { fontFamily: fonts.body, fontSize: 11.5, color: colors.outline, textDecorationLine: 'line-through' },
});
