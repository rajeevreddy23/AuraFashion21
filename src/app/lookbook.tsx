/**
 * The Lookbook: editorial stories for the boutique's own collections, each with a full-bleed photograph,
 * the story behind it and the pieces to shop. Classic reads like a fashion magazine; Gen-Z like a sticker zine.
 * Responsive: phone = stacked stories; laptop = photo and words side by side, alternating sides.
 */
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { BW, colors, EDGE, fonts, GENZ, pal, sticker } from '@/theme';
import { BackHeader, Row, Screen } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { FadeInUp, PressScale } from '@/components/anim';
import { Photo } from '@/components/Photo';
import { useWide } from '@/components/Nav';
import { TopImg } from '@/components/home/Premium';
import { useApp } from '@/store/useApp';
import { Product } from '@/data/mock';
import { rupee } from '@/config/pricing';
import { IMAGES } from '@/data/images';

/** Only pieces with a real photograph go in an editorial rail (placeholders would spoil the page). */
const hasPhoto = (p: Product) => !!IMAGES[p.image] || /^https:\/\//.test(p.image);

const INK = GENZ ? '#24131F' : colors.onSurface;

type Story = { id: string; kicker: string; title: string; z: string; body: string; zb: string; photo: string; pick: (p: Product) => boolean; bg: string; grad: readonly [string, string] };
const STORIES: Story[] = [
  { id: 'festive', kicker: 'CHAPTER I · THE FESTIVE EDIT', title: 'Jewel tones for\nthe festive season', z: 'festive szn,\nbut make it shine', body: 'Emerald zardozi, black sequin, rose-gold crystal and royal purple zari: four sarees finished by hand in the Aura Studios atelier, made for evenings that matter.', zb: 'zardozi, sequins, crystals and zari. four sarees that steal every room.', photo: 'emerald-zardozi-front', pick: (p) => !!p.series?.startsWith('SR-'), bg: pal.lilac, grad: ['#06140F', '#0F2A20'] },
  { id: 'ruffle', kicker: 'CHAPTER II · THE RUFFLE EDIT', title: 'Soft ruffles,\nmodern drapes', z: 'ruffles on\nruffles ✿', body: 'Pre-draped ruffle sarees in lilac, champagne, ivory and dusty sky. Light enough for a sangeet, easy enough to wear in minutes.', zb: 'pre-draped, featherlight and ready in 2 minutes. sangeet sorted.', photo: 'ruffle-lilac-front', pick: (p) => p.id.startsWith('rf'), bg: pal.bubble, grad: ['#17121C', '#2E2438'] },
  { id: 'blossom', kicker: 'CHAPTER III · THE BLOSSOM COLLECTION', title: 'Florals, embroidered\nin sheer organza', z: 'blossom\ncore 🌸', body: 'Ten organza sarees with hand-embroidered florals, from royal maroon to ocean teal. Our signature design series.', zb: 'ten sheer organza sarees covered in hand-done florals.', photo: 'blossom-view-front', pick: (p) => p.tags.includes('Blossom Collection'), bg: pal.mint, grad: ['#1A0B0E', '#3A1720'] },
  { id: 'bridal', kicker: 'CHAPTER IV · THE BRIDAL ROOM', title: 'For the day\nyou will remember', z: 'the bride\nera 💍', body: 'Velvet and raw-silk lehengas with antique zari and zardozi, stitched to measure by our master tailors.', zb: 'velvet, zardozi and all the drama. stitched to your exact size.', photo: 'purple-silk-front', pick: (p) => p.tags.includes('Bridal'), bg: pal.butter, grad: ['#0B0B0B', '#26282C'] },
];

export default function Lookbook() {
  const wide = useWide();
  const { width } = useWindowDimensions();
  const products = useApp((s) => s.products);
  const pad = wide ? 32 : 16;
  const h1 = wide ? 64 : Math.round(Math.min(46, Math.max(34, width * 0.1)));
  return (
    <Screen header={<BackHeader title={GENZ ? 'lookbook' : 'The Lookbook'} sub={GENZ ? 'the edits, explained' : 'Stories from the atelier'} />} pad={false} bg={GENZ ? '#FFF9F2' : colors.surface} maxW={wide ? 1240 : 640}>
      <View style={{ paddingHorizontal: pad, paddingBottom: 40 }}>
        <FadeInUp style={{ marginTop: 20 }}>
          <Text style={GENZ ? s.zKick : s.cKick}>{GENZ ? 'VOL. 01 ✦ WINTER 2026' : 'VOLUME 01 · WINTER 2026'}</Text>
          <Text style={[GENZ ? s.zH1 : s.cH1, { fontSize: h1, lineHeight: h1 * 1.04 }]}>{GENZ ? 'the lookbook' : 'The Lookbook'}</Text>
          <Text style={GENZ ? s.zLead : s.cLead}>{GENZ ? 'four edits, all made in our atelier. tap any fit to try it on or get it in your size.' : 'Four chapters from the Aura Studios atelier. Every piece can be tried on your own photograph and stitched to your measurements.'}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginTop: 16 }}>
            {STORIES.map((x, k) => (
              <View key={x.id} style={GENZ ? [s.zChip, sticker(2), { backgroundColor: x.bg }] : s.cChip}>
                <Text style={GENZ ? s.zChipT : s.cChipT}>{GENZ ? `${k + 1}. ${x.id}` : `${['I', 'II', 'III', 'IV'][k]} · ${x.id[0].toUpperCase() + x.id.slice(1)}`}</Text>
              </View>
            ))}
          </ScrollView>
        </FadeInUp>

        {STORIES.map((x, k) => (
          <StoryBlock key={x.id} x={x} k={k} items={products.filter((p) => x.pick(p) && hasPhoto(p)).slice(0, 10)} wide={wide} />
        ))}

        <FadeInUp style={{ marginTop: 36 }}>
          <PressScale onPress={() => router.push('/custom/request')} accessibilityRole="link" accessibilityLabel="Request a bespoke piece">
            {GENZ ? (
              <View style={[s.zEnd, sticker(5)]}>
                <Text style={s.zEndH}>didn't find the one?</Text>
                <Text style={s.zEndB}>post your idea and real boutiques send you quotes. your money waits in escrow.</Text>
                <Row gap={8} style={[s.zBtn, sticker(3, '#000')]}><Text style={s.zBtnT}>get it stitched</Text><Icon name="arrow_forward" size={16} color={INK} /></Row>
              </View>
            ) : (
              <LinearGradient colors={['#0B0B0B', '#26282C']} style={s.cEnd}>
                <Text style={s.cEndK}>BESPOKE</Text>
                <Text style={s.cEndH}>Commission a piece of your own</Text>
                <Text style={s.cEndB}>Share your idea and verified boutiques will quote. Your payment is held in escrow until you approve each stage.</Text>
                <Row gap={8} style={s.cBtn}><Text style={s.cBtnT}>Request a quote</Text><Icon name="arrow_forward" size={16} color="#111" /></Row>
              </LinearGradient>
            )}
          </PressScale>
        </FadeInUp>
      </View>
    </Screen>
  );
}

function StoryBlock({ x, k, items, wide }: { x: Story; k: number; items: Product[]; wide: boolean }) {
  const flip = wide && k % 2 === 1;
  const photoH = wide ? 560 : 440;
  return (
    <FadeInUp style={{ marginTop: wide ? 56 : 40 }}>
      <View style={[wide && { flexDirection: flip ? 'row-reverse' : 'row', alignItems: 'stretch', gap: 40 }]}>
        <View style={[{ height: photoH, overflow: 'hidden' }, wide && { flex: 1 }, GENZ ? [s.zPhoto, sticker(5), { backgroundColor: x.bg }] : s.cPhoto]}>
          <TopImg src={x.photo} />
          {GENZ ? null : <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.55)']} locations={[0.6, 1]} style={StyleSheet.absoluteFill} />}
          {GENZ ? (
            <View style={[s.zNum, sticker(2)]}><Text style={s.zNumT}>{String(k + 1).padStart(2, '0')}</Text></View>
          ) : (
            <Text style={s.cNum}>{['I', 'II', 'III', 'IV'][k]}</Text>
          )}
        </View>
        <View style={[{ justifyContent: 'center', paddingTop: wide ? 0 : 18 }, wide && { flex: 1 }]}>
          <Text style={GENZ ? s.zKick : s.cKick}>{x.kicker}</Text>
          <Text style={GENZ ? [s.zH2, wide && { fontSize: 44, lineHeight: 46 }] : [s.cH2, wide && { fontSize: 44, lineHeight: 48 }]}>{GENZ ? x.z : x.title}</Text>
          <Text style={GENZ ? s.zLead : s.cLead}>{GENZ ? x.zb : x.body}</Text>
          {items.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingVertical: 16, paddingRight: 8 }}>
              {items.map((p) => (
                <PressScale key={p.id} onPress={() => router.push(`/product/${p.id}`)} accessibilityRole="link" accessibilityLabel={`${p.title}, ${rupee(p.price)}`}>
                  <View style={[{ width: 132 }, GENZ && [s.zCard, sticker(3)]]}>
                    <Photo src={p.image} label={p.title} style={[{ width: GENZ ? 116 : 132, height: GENZ ? 150 : 176 }, GENZ ? { borderRadius: 12 } : null]} />
                    <Text style={GENZ ? s.zCardT : s.cCardT} numberOfLines={1}>{GENZ ? p.title.toLowerCase() : p.title}</Text>
                    <Text style={GENZ ? s.zCardP : s.cCardP}>{rupee(p.price)}</Text>
                  </View>
                </PressScale>
              ))}
            </ScrollView>
          ) : null}
          <Row gap={10} style={{ flexWrap: 'wrap' }}>
            <Pressable onPress={() => router.push({ pathname: '/(tabs)/shop', params: { cat: x.id === 'bridal' ? 'Lehenga' : 'Sarees' } })} style={GENZ ? [s.zBtn, sticker(3), { backgroundColor: INK }] : [s.cBtn, { backgroundColor: INK }]} accessibilityRole="link">
              <Text style={GENZ ? [s.zBtnT, { color: '#fff' }] : [s.cBtnT, { color: '#fff' }]}>{GENZ ? 'shop the edit' : 'Shop the edit'}</Text>
              <Icon name="arrow_forward" size={16} color="#fff" />
            </Pressable>
            <Pressable onPress={() => router.push('/tryon/share')} style={GENZ ? [s.zBtn, sticker(3), { backgroundColor: '#fff' }] : [s.cBtn, { backgroundColor: '#fff', borderWidth: 1, borderColor: INK }]} accessibilityRole="link">
              <Text style={GENZ ? s.zBtnT : s.cBtnT}>{GENZ ? 'try it on' : 'Try it on'}</Text>
            </Pressable>
          </Row>
        </View>
      </View>
    </FadeInUp>
  );
}

const s = StyleSheet.create({
  cKick: { fontFamily: fonts.bodySemi, fontSize: 11, letterSpacing: 2, color: colors.gold },
  cH1: { fontFamily: fonts.serif, color: INK, marginTop: 6 },
  cH2: { fontFamily: fonts.serif, fontSize: 32, lineHeight: 36, color: INK, marginTop: 6 },
  cLead: { fontFamily: fonts.body, fontSize: 15, lineHeight: 23, color: colors.onSurfaceVariant, marginTop: 10, maxWidth: 560 },
  cChip: { borderWidth: 1, borderColor: colors.outlineVariant, paddingHorizontal: 14, paddingVertical: 8 },
  cChipT: { fontFamily: fonts.bodyMedium, fontSize: 12, letterSpacing: 0.8, color: INK },
  cPhoto: { backgroundColor: '#111', borderRadius: 2 },
  cNum: { position: 'absolute', left: 22, bottom: 14, fontFamily: fonts.serif, fontSize: 64, color: 'rgba(255,255,255,0.92)' },
  cCardT: { fontFamily: fonts.headSemi, fontSize: 13, color: INK, marginTop: 8 },
  cCardP: { fontFamily: fonts.body, fontSize: 12.5, color: colors.onSurfaceVariant, marginTop: 1 },
  cBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#F4F5F7', paddingHorizontal: 18, height: 44, borderRadius: 2, alignSelf: 'flex-start', marginTop: 4 },
  cBtnT: { fontFamily: fonts.bodySemi, fontSize: 13, letterSpacing: 0.6, color: '#111' },
  cEnd: { padding: 32, borderRadius: 2 },
  cEndK: { fontFamily: fonts.bodySemi, fontSize: 11, letterSpacing: 2, color: colors.goldLight },
  cEndH: { fontFamily: fonts.serif, fontSize: 32, lineHeight: 36, color: '#fff', marginTop: 6 },
  cEndB: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, color: 'rgba(255,255,255,0.78)', marginTop: 8, marginBottom: 16, maxWidth: 520 },

  zKick: { fontFamily: fonts.headExtra, fontSize: 12, letterSpacing: 1.2, color: '#C2257A' },
  zH1: { fontFamily: fonts.display, color: INK, letterSpacing: -1.5, marginTop: 4 },
  zH2: { fontFamily: fonts.display, fontSize: 34, lineHeight: 36, color: INK, letterSpacing: -1, marginTop: 4 },
  zLead: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 22, color: '#5E4B66', marginTop: 8, maxWidth: 560 },
  zChip: { borderWidth: 2, borderColor: INK, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  zChipT: { fontFamily: fonts.headExtra, fontSize: 13, color: INK },
  zPhoto: { borderRadius: 26, borderWidth: BW, borderColor: EDGE },
  zNum: { position: 'absolute', left: 14, top: 14, backgroundColor: pal.sun, borderWidth: 2, borderColor: INK, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  zNumT: { fontFamily: fonts.headExtra, fontSize: 16, color: INK },
  zCard: { backgroundColor: '#fff', borderWidth: 2, borderColor: INK, borderRadius: 16, padding: 8 },
  zCardT: { fontFamily: fonts.headExtra, fontSize: 13, color: INK, marginTop: 6 },
  zCardP: { fontFamily: fonts.bodySemi, fontSize: 12.5, color: '#C2257A' },
  zBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', borderWidth: 2, borderColor: INK, borderRadius: 999, paddingHorizontal: 18, height: 44, backgroundColor: pal.sun, marginTop: 4 },
  zBtnT: { fontFamily: fonts.headExtra, fontSize: 14, color: INK },
  zEnd: { backgroundColor: pal.lilac, borderRadius: 26, borderWidth: BW, borderColor: EDGE, padding: 24 },
  zEndH: { fontFamily: fonts.display, fontSize: 30, lineHeight: 32, color: INK, letterSpacing: -0.8 },
  zEndB: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 22, color: '#3C2A44', marginTop: 6, marginBottom: 14 },
});
