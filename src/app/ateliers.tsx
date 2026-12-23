/**
 * Ateliers: every verified boutique selling on Dressmate, with what they make, their price range and a few pieces.
 * (Route is /ateliers, not /boutiques, because /boutique… is the seller area.)
 * Built from the live product list, so new boutiques appear on their own. Search filters by name, craft or category.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { BW, colors, EDGE, fonts, GENZ, pal, sticker } from '@/theme';
import { BackHeader, Row, Screen } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { FadeInUp, PressScale } from '@/components/anim';
import { Photo } from '@/components/Photo';
import { ProductArt } from '@/components/shop';
import { useWide } from '@/components/Nav';
import { useApp } from '@/store/useApp';
import { inMode, Product } from '@/data/mock';
import { rupee } from '@/config/pricing';
import { highestPrice, lowestPrice, NO_PRICE } from '@/data/price';
import { IMAGES } from '@/data/images';

const hasPhoto = (p: Product) => !!IMAGES[p.image] || /^https:\/\//.test(p.image);

const INK = colors.onSurface;
const TINTS = [pal.lilac, pal.peach, pal.mint, pal.sky, pal.butter, pal.bubble];

type Atelier = { id: string; name: string; items: Product[]; cats: string[]; crafts: string[]; lo?: number; hi?: number; rating: number; custom: boolean };

export function buildAteliers(products: Product[]): Atelier[] {
  const by = new Map<string, Product[]>();
  for (const p of products) by.set(p.boutiqueId, [...(by.get(p.boutiqueId) ?? []), p]);
  return Array.from(by.entries())
    .map(([id, items]) => {
      const count = (xs: string[]) => Array.from(xs.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, number>()).entries()).sort((a, b) => b[1] - a[1]).map(([x]) => x);
      const rated = items.filter((p) => p.reviews > 0);
      return {
        id,
        name: items[0].boutique,
        items: [...items].sort((a, b) => Number(hasPhoto(b)) - Number(hasPhoto(a))),
        cats: count(items.map((p) => p.category)).slice(0, 3),
        crafts: count(items.flatMap((p) => p.tags.filter((t) => !/wear|collection|co-ord|crop top|bodycon|jumpsuit|pant set|kurti|salwar/i.test(t)))).slice(0, 3),
        lo: lowestPrice(items),
        hi: highestPrice(items),
        rating: rated.length ? rated.reduce((n, p) => n + p.rating, 0) / rated.length : 0,
        custom: items.some((p) => p.customizable || p.sizes.includes('Custom')),
      };
    })
    .sort((a, b) => b.items.length - a.items.length);
}

export default function Ateliers() {
  const wide = useWide();
  const { width } = useWindowDimensions();
  const all = useApp((s) => s.products);
  const [q, setQ] = useState('');
  const list = useMemo(() => buildAteliers(all.filter((p) => inMode(p, GENZ))), [all]);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? list.filter((a) => (a.name + a.cats.join(' ') + a.crafts.join(' ')).toLowerCase().includes(t)) : list;
  }, [list, q]);
  const cols = width >= 1200 ? 3 : width >= 760 ? 2 : 1;
  const pad = wide ? 32 : 16;
  return (
    <Screen header={<BackHeader title={GENZ ? 'boutiques' : 'Our Ateliers'} sub={GENZ ? 'real people, real stitching' : 'Verified boutiques on Dressmate'} />} pad={false} bg={colors.surface} maxW={wide ? 1240 : 640}>
      <View style={{ paddingHorizontal: pad, paddingBottom: 40 }}>
        <FadeInUp style={{ marginTop: 20 }}>
          <Text style={GENZ ? s.zKick : s.cKick}>{GENZ ? 'MADE BY HAND ✦' : 'THE MAKERS'}</Text>
          <Text style={GENZ ? s.zH1 : s.cH1}>{GENZ ? 'meet the boutiques' : 'The ateliers behind\nevery piece'}</Text>
          <Text style={GENZ ? s.zLead : s.cLead}>{GENZ ? `${list.length} verified boutiques. every one checked before they can take your order.` : `${list.length} verified boutiques and studios. Each one is checked before it can accept orders, and every bespoke payment is held in escrow.`}</Text>
          <Row gap={10} style={[GENZ ? [s.zSearch, sticker(3)] : s.cSearch, { marginTop: 16 }]}>
            <Icon name="search" size={19} color={GENZ ? INK : colors.onSurfaceVariant} />
            <TextInput value={q} onChangeText={(t) => setQ(t.slice(0, 60))} placeholder={GENZ ? 'search boutiques, zardozi, sarees…' : 'Search by name, craft or category'} placeholderTextColor={colors.outline} style={s.input} accessibilityLabel="Search boutiques" maxLength={60} autoCorrect={false} />
            {q ? <Pressable onPress={() => setQ('')} hitSlop={8} accessibilityLabel="Clear search"><Icon name="close" size={18} color={INK} /></Pressable> : null}
          </Row>
        </FadeInUp>

        <View style={[s.grid, { marginTop: 18 }]}>
          {shown.map((a, k) => (
            <View key={a.id} style={{ width: `${100 / cols}%`, padding: 7 }}>
              <FadeInUp delay={Math.min(k, 6) * 50}>
                <Card a={a} k={k} />
              </FadeInUp>
            </View>
          ))}
        </View>
        {shown.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 40 }}>
            <Icon name="storefront" size={32} color={colors.outline} />
            <Text style={[s.cLead, { textAlign: 'center' }]}>{GENZ ? 'no boutique matches that. try another word?' : 'No atelier matches that search.'}</Text>
          </View>
        ) : null}

        <FadeInUp style={{ marginTop: 26 }}>
          <Pressable onPress={() => router.push('/login')} style={GENZ ? [s.zJoin, sticker(4)] : s.cJoin} accessibilityRole="link" accessibilityLabel="Sell on Dressmate">
            <Icon name="storefront" size={22} color={GENZ ? INK : colors.goldLight} />
            <View style={{ flex: 1 }}>
              <Text style={GENZ ? s.zJoinT : s.cJoinT}>{GENZ ? 'run a boutique? sell here' : 'Run a boutique? Join Dressmate'}</Text>
              <Text style={GENZ ? s.zJoinS : s.cJoinS}>{GENZ ? 'get stitching leads, tech packs and escrow payouts.' : 'Receive stitching leads and tech packs, with payouts protected by escrow.'}</Text>
            </View>
            <Icon name="arrow_forward" size={18} color={GENZ ? INK : '#fff'} />
          </Pressable>
        </FadeInUp>
      </View>
    </Screen>
  );
}

function Card({ a, k }: { a: Atelier; k: number }) {
  const initials = a.name.split(' ').map((w) => w[0]).slice(0, 2).join('');
  const open = () => router.push({ pathname: '/(tabs)/shop', params: { q: a.name } });
  return (
    <PressScale onPress={open} accessibilityRole="link" accessibilityLabel={`${a.name}: ${a.items.length} pieces`}>
      <View style={GENZ ? [s.zCard, sticker(4), { backgroundColor: TINTS[k % TINTS.length] }] : s.cCard}>
        <Row gap={12}>
          <View style={GENZ ? s.zLogo : s.cLogo}><Text style={GENZ ? s.zLogoT : s.cLogoT}>{initials}</Text></View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={GENZ ? s.zName : s.cName} numberOfLines={1}>{a.name}</Text>
            <Row gap={4}>
              <Icon name="verified" size={13} color={GENZ ? INK : colors.success} />
              <Text style={s.meta}>{GENZ ? 'verified' : 'Verified'} · {a.items.length} {a.items.length === 1 ? 'piece' : 'pieces'}{a.rating ? ` · ★ ${a.rating.toFixed(1)}` : ''}</Text>
            </Row>
          </View>
        </Row>
        <Row gap={8} style={{ marginTop: 12 }}>
          {a.items.slice(0, 3).map((p) => (
            <View key={p.id} style={{ flex: 1 }}>
              <Photo src={p.image} label={p.title} art={hasPhoto(p) ? undefined : <ProductArt p={p} />} style={[{ width: '100%', aspectRatio: 0.75 }, GENZ ? { borderRadius: 12, borderWidth: 2, borderColor: INK } : { borderRadius: 2 }]} />
            </View>
          ))}
          {a.items.length < 3 ? Array.from({ length: 3 - a.items.length }).map((_, i) => <View key={i} style={{ flex: 1 }} />) : null}
        </Row>
        <Row gap={6} style={{ marginTop: 12, flexWrap: 'wrap' }}>
          {[...a.cats, ...a.crafts].slice(0, 4).map((t) => (
            <View key={t} style={GENZ ? s.zTag : s.cTag}><Text style={GENZ ? s.zTagT : s.cTagT}>{GENZ ? t.toLowerCase() : t}</Text></View>
          ))}
          {a.custom ? <View style={GENZ ? [s.zTag, { backgroundColor: pal.sun }] : [s.cTag, { borderColor: colors.gold }]}><Text style={GENZ ? s.zTagT : s.cTagT}>{GENZ ? 'custom fits' : 'Made to measure'}</Text></View> : null}
        </Row>
        <Row style={{ justifyContent: 'space-between', marginTop: 12 }}>
          <Text style={s.range}>{a.lo === undefined || a.hi === undefined ? NO_PRICE : a.lo === a.hi ? rupee(a.lo) : `${rupee(a.lo)} – ${rupee(a.hi)}`}</Text>
          <Row gap={4}><Text style={GENZ ? s.zMore : s.cMore}>{GENZ ? 'see fits' : 'View pieces'}</Text><Icon name="arrow_forward" size={14} color={INK} /></Row>
        </Row>
      </View>
    </PressScale>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -7 },
  input: { flex: 1, fontFamily: fonts.body, fontSize: 15, color: INK, paddingVertical: 0, minWidth: 0 },
  meta: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.onSurfaceVariant },
  range: { fontFamily: fonts.bodySemi, fontSize: 13, color: INK },

  cKick: { fontFamily: fonts.bodySemi, fontSize: 11, letterSpacing: 2, color: colors.gold },
  cH1: { fontFamily: fonts.serif, fontSize: 40, lineHeight: 44, color: INK, marginTop: 6 },
  cLead: { fontFamily: fonts.body, fontSize: 15, lineHeight: 23, color: colors.onSurfaceVariant, marginTop: 10, maxWidth: 620 },
  cSearch: { borderWidth: 1, borderColor: colors.inputBorder, height: 48, paddingHorizontal: 14, alignItems: 'center', borderRadius: 2, backgroundColor: '#fff', maxWidth: 560 },
  cCard: { borderWidth: 1, borderColor: colors.hairline, backgroundColor: '#fff', padding: 16, borderRadius: 2 },
  cLogo: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#111', alignItems: 'center', justifyContent: 'center' },
  cLogoT: { fontFamily: fonts.serif, fontSize: 18, color: colors.goldLight },
  cName: { fontFamily: fonts.serif, fontSize: 21, color: INK },
  cTag: { borderWidth: 1, borderColor: colors.outlineVariant, paddingHorizontal: 9, paddingVertical: 4 },
  cTagT: { fontFamily: fonts.bodyMedium, fontSize: 11, color: INK, letterSpacing: 0.3 },
  cMore: { fontFamily: fonts.bodySemi, fontSize: 12.5, color: INK, letterSpacing: 0.4 },
  cJoin: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#0B0B0B', padding: 20, borderRadius: 2 },
  cJoinT: { fontFamily: fonts.serif, fontSize: 22, color: '#fff' },
  cJoinS: { fontFamily: fonts.body, fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 2 },

  zKick: { fontFamily: fonts.headExtra, fontSize: 12, letterSpacing: 1.2, color: '#C2257A' },
  zH1: { fontFamily: fonts.display, fontSize: 40, lineHeight: 42, color: INK, letterSpacing: -1.2, marginTop: 4 },
  zLead: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 22, color: '#5E4B66', marginTop: 8, maxWidth: 620 },
  zSearch: { borderWidth: 2, borderColor: INK, height: 50, paddingHorizontal: 14, alignItems: 'center', borderRadius: 999, backgroundColor: '#fff', maxWidth: 560 },
  zCard: { borderWidth: BW, borderColor: EDGE, padding: 14, borderRadius: 22 },
  zLogo: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#fff', borderWidth: 2, borderColor: INK, alignItems: 'center', justifyContent: 'center' },
  zLogoT: { fontFamily: fonts.headExtra, fontSize: 16, color: INK },
  zName: { fontFamily: fonts.headExtra, fontSize: 17, color: INK },
  zTag: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: INK, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  zTagT: { fontFamily: fonts.headSemi, fontSize: 11.5, color: INK },
  zMore: { fontFamily: fonts.headExtra, fontSize: 13, color: INK },
  zJoin: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: pal.butter, padding: 18, borderRadius: 22, borderWidth: BW, borderColor: EDGE },
  zJoinT: { fontFamily: fonts.headExtra, fontSize: 18, color: INK },
  zJoinS: { fontFamily: fonts.bodyMedium, fontSize: 13, color: '#3C2A44', marginTop: 2 },
});
