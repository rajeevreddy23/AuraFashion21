/**
 * Classic home hero: five full-width slides on a slide track, each one a different layout.
 * - cover: one bridal photo edge to edge, the title centred over it
 * - offer: a deep panel with the store's real best discount beside a tall photo
 * - triptych: three sarees side by side with a card across the middle
 * - arch: an arch-shaped photo in a gold outline on ivory, for the new sharara class
 * - frame: menswear in an offset gold frame on the deep colour
 * Swipe or drag to slide, or use the dots and arrows. It slides on by itself until someone touches it.
 * Every photo is a real piece in the shop and every number comes from the catalogue.
 */
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, lux } from '@/theme';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { useWide } from '@/components/Nav';
import { useApp } from '@/store/useApp';
import { inMode, Product } from '@/data/mock';
import { discountOf } from '@/data/shopFilter';
import HeroSlider, { Slide, useSlideIndex } from './HeroSlider';
import { hasPhoto } from './kit';
import { kenBurns, pop, rise, sheen, slideIn } from './motion';

const GOLD = lux.line;
const shop = (params: Record<string, string>) => () => router.push({ pathname: '/(tabs)/shop', params });
const open = (p?: Product) => () => p && router.push({ pathname: '/product/[id]', params: { id: p.id } });
const edit = (id: string) => () => router.push({ pathname: '/edit/[id]', params: { id } });

function Btn({ label, onPress, light, outline }: { label: string; onPress: () => void; light?: boolean; outline?: boolean }) {
  const fg = outline ? (light ? '#fff' : lux.ink) : light ? lux.ink : '#fff';
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[st.btn, outline ? { borderWidth: 1, borderColor: light ? 'rgba(255,255,255,0.8)' : lux.ink } : { backgroundColor: light ? '#fff' : lux.ink }]}>
      <Text style={[st.btnT, { color: fg }]}>{label}</Text>
      <Icon name="arrow_forward" size={15} color={fg} />
    </Pressable>
  );
}

function Pic({ p, delay = 0, dir = 1 }: { p?: Product; delay?: number; dir?: number }) {
  return <View style={[StyleSheet.absoluteFillObject, kenBurns(delay, dir)]}><Photo src={p?.image} label={p?.title} style={StyleSheet.absoluteFill} /></View>;
}

export default function ClassicHeroSlider() {
  const all = useApp((s) => s.products);
  const wide = useWide();
  const list = useMemo(() => all.filter((p) => inMode(p, false) && hasPhoto(p)), [all]);
  const of = (f: (p: Product) => boolean) => list.filter(f);
  const lehenga = useMemo(() => of((p) => p.category === 'Lehenga'), [list]);
  const sarees = useMemo(() => of((p) => p.category === 'Sarees' && /^https?:/.test(p.image)), [list]);
  const sharara = useMemo(() => of((p) => p.category === 'Sharara'), [list]);
  const men = useMemo(() => of((p) => p.category === 'Menswear'), [list]);
  const best = useMemo(() => lehenga.reduce((m, p) => Math.max(m, discountOf(p)), 0), [lehenga]);
  const sareeSet = sarees.length >= 3 ? sarees : of((p) => p.category === 'Sarees');

  const slides: Slide[] = [];
  if (lehenga[0]) slides.push({
    key: 'cover', label: 'The wedding edit',
    render: (w, h) => (
      <Pressable style={{ flex: 1 }} onPress={edit('bridal')} accessibilityRole="link" accessibilityLabel="The wedding edit">
        <Pic p={lehenga[0]} />
        <LinearGradient colors={['rgba(0,0,0,0.25)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.78)']} locations={[0, 0.35, 1]} style={StyleSheet.absoluteFill} />
        <View pointerEvents="none" style={[st.sheen, sheen(900)]} />
        <View style={[st.center, { bottom: wide ? 90 : 70 }]}>
          <View style={rise(100)}><Text style={st.kickL}>THE WEDDING EDIT · {lehenga.length} LEHENGAS</Text></View>
          <View style={pop(240)}><Text style={[st.title, { color: '#fff', textAlign: 'center', fontSize: wide ? 64 : Math.min(44, w * 0.11), lineHeight: wide ? 66 : Math.min(46, w * 0.115) }]}>Dressed for{'\n'}every ceremony</Text></View>
          <View style={[st.rule, { alignSelf: 'center' }, rise(380)]} />
          <View style={[{ flexDirection: 'row', gap: 10, justifyContent: 'center' }, rise(480)]}>
            <Btn label="Shop lehengas" onPress={shop({ cat: 'Lehenga' })} light />
            {wide ? <Btn label="Open the edit" onPress={edit('bridal')} light outline /> : null}
          </View>
        </View>
      </Pressable>
    ),
  });
  if (lehenga[1] && best > 0) slides.push({
    key: 'offer', label: `Up to ${best}% off`,
    render: (w, h) => {
      const p = lehenga[1];
      const panel = (
        <LinearGradient colors={lux.hero as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[{ padding: wide ? 44 : 22, paddingBottom: wide ? 44 : 58, justifyContent: 'center' }, wide ? { flex: 1 } : { height: h * 0.48 }]}>
          <View style={slideIn(80)}><Text style={[st.kickL, { textAlign: 'left' }]}>THE BRIDAL OFFER</Text></View>
          <View style={[{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }, pop(200)]}>
            <Text style={[st.small, { color: lux.onNightSoft, marginBottom: wide ? 18 : 10 }]}>UP TO</Text>
            <Text style={[st.title, { color: GOLD, fontSize: wide ? 120 : 78, lineHeight: wide ? 118 : 78 }]}>{best}%</Text>
          </View>
          <View style={rise(360)}><Text style={[st.title, { color: '#fff', fontSize: wide ? 34 : 24, lineHeight: wide ? 38 : 28 }]}>off bridal lehengas</Text></View>
          <View style={rise(480)}><Btn label="Shop the offer" onPress={shop({ cat: 'Lehenga' })} light /></View>
        </LinearGradient>
      );
      const photo = (
        <Pressable onPress={open(p)} style={[{ overflow: 'hidden' }, wide ? { flex: 1 } : { flex: 1 }]} accessibilityRole="link" accessibilityLabel={p.title}>
          <Pic p={p} dir={-1} />
          <View style={[st.tag, rise(600)]}><Text style={st.tagT} numberOfLines={1}>{p.title}</Text><Text style={st.tagS}>{discountOf(p)}% off</Text></View>
        </Pressable>
      );
      return <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column' }}>{wide ? <>{panel}{photo}</> : <>{photo}{panel}</>}</View>;
    },
  });
  if (sareeSet.length >= 3) slides.push({
    key: 'triptych', label: 'Festive sarees',
    render: (w, h) => (
      <View style={{ flex: 1, backgroundColor: lux.night }}>
        <View style={{ flex: 1, flexDirection: 'row', gap: 3 }}>
          {sareeSet.slice(0, 3).map((p, k) => (
            <Pressable key={p.id} onPress={open(p)} style={[{ flex: 1, overflow: 'hidden' }, rise(k * 160, 40)]} accessibilityRole="link" accessibilityLabel={p.title}>
              <Pic p={p} delay={k * 600} dir={k % 2 ? -1 : 1} />
            </Pressable>
          ))}
        </View>
        <View style={[st.card, { left: wide ? w * 0.3 : 22, right: wide ? w * 0.3 : 22, bottom: wide ? 84 : 66 }, rise(420)]}>
          <Text style={st.kickD}>FESTIVE SAREES</Text>
          <Text style={[st.title, { color: lux.ink, textAlign: 'center', fontSize: wide ? 40 : 28, lineHeight: wide ? 44 : 31 }]}>Six yards, many moods</Text>
          <Text style={[st.small, { textAlign: 'center', marginTop: 6 }]}>{sareeSet.length} sarees · organza, silk and tissue</Text>
          <View style={{ alignItems: 'center' }}><Btn label="Explore sarees" onPress={edit('silk')} /></View>
        </View>
      </View>
    ),
  });
  if (sharara[0]) slides.push({
    key: 'arch', label: 'Sharara season',
    render: (w, h) => {
      const aw = wide ? Math.min(330, h * 0.62) : Math.min(w * 0.62, h * 0.5);
      const ah = aw * 1.3;
      return (
        <View style={{ flex: 1, backgroundColor: lux.paper, flexDirection: wide ? 'row' : 'column', alignItems: 'center', justifyContent: 'center', gap: wide ? 60 : 18, paddingBottom: wide ? 0 : 40 }}>
          <View style={pop(120)}>
            <View style={[st.archLine, { width: aw + 18, height: ah + 18, borderTopLeftRadius: (aw + 18) / 2, borderTopRightRadius: (aw + 18) / 2 }]} />
            <Pressable onPress={open(sharara[0])} style={{ width: aw, height: ah, borderTopLeftRadius: aw / 2, borderTopRightRadius: aw / 2, overflow: 'hidden', margin: 9 }} accessibilityRole="link" accessibilityLabel={sharara[0].title}>
              <Pic p={sharara[0]} />
            </Pressable>
          </View>
          <View style={{ alignItems: wide ? 'flex-start' : 'center', maxWidth: 420, paddingHorizontal: 22 }}>
            <View style={slideIn(260)}><Text style={st.kickD}>NEW CLASS · SHARARA & GHARARA</Text></View>
            <View style={rise(360)}><Text style={[st.title, { color: lux.ink, textAlign: wide ? 'left' : 'center', fontSize: wide ? 54 : 32, lineHeight: wide ? 56 : 34 }]}>Sharara Season</Text></View>
            {wide ? <View style={rise(460)}><Text style={[st.body, { color: lux.ink }]}>Flared from the knee, light to dance in, finished with a long dupatta. {sharara.length} sets, stitched to your size.</Text></View> : null}
            <View style={rise(540)}><Btn label="See the shararas" onPress={edit('sharara')} /></View>
          </View>
        </View>
      );
    },
  });
  if (men[0]) slides.push({
    key: 'frame', label: 'For the groom',
    render: (w, h) => {
      const fw = wide ? Math.min(360, h * 0.66) : w * 0.56;
      const fh = fw * 1.3;
      return (
        <View style={{ flex: 1, backgroundColor: lux.night, flexDirection: wide ? 'row-reverse' : 'column', alignItems: 'center', justifyContent: 'center', gap: wide ? 70 : 22, paddingBottom: wide ? 0 : 44 }}>
          <View style={{ width: fw + 16, height: fh + 16 }}>
            <View style={[st.offset, { width: fw, height: fh }, slideIn(160, 30)]} />
            <Pressable onPress={open(men[0])} style={[{ width: fw, height: fh, overflow: 'hidden' }, rise(80)]} accessibilityRole="link" accessibilityLabel={men[0].title}>
              <Pic p={men[0]} />
            </Pressable>
          </View>
          <View style={{ alignItems: wide ? 'flex-start' : 'center', maxWidth: 420, paddingHorizontal: 22 }}>
            <View style={slideIn(260)}><Text style={st.kickL}>MENSWEAR · {men.length} PIECES</Text></View>
            <View style={rise(360)}><Text style={[st.title, { color: '#fff', textAlign: wide ? 'left' : 'center', fontSize: wide ? 54 : 30, lineHeight: wide ? 56 : 33 }]}>The groom &{wide ? '\n' : ' '}the family</Text></View>
            <View style={rise(480)}><Btn label="Shop menswear" onPress={edit('groom')} light /></View>
          </View>
        </View>
      );
    },
  });

  const { i, set, every } = useSlideIndex(slides.length, 6500);
  if (!slides.length) return null;
  const h = wide ? 560 : 600;
  return <HeroSlider slides={slides} height={h} index={Math.min(i, slides.length - 1)} onIndex={set} every={every} label="The Dressmate collections, swipe for more" style={{ backgroundColor: lux.night }} />;
}

const st = StyleSheet.create({
  center: { position: 'absolute', left: 20, right: 20, alignItems: 'center' },
  kickL: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 2.4, color: GOLD, textAlign: 'center' },
  kickD: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 2.4, color: lux.kicker, textAlign: 'center' },
  title: { fontFamily: fonts.serif, marginTop: 10 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 23, marginTop: 10 },
  small: { fontFamily: fonts.bodySemi, fontSize: 12, letterSpacing: 1.2, color: colors.onSurfaceVariant },
  rule: { width: 56, height: 1, backgroundColor: GOLD, marginVertical: 16 },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', height: 44, paddingHorizontal: 20, borderRadius: 2, marginTop: 16 },
  btnT: { fontFamily: fonts.bodyBold, fontSize: 13, letterSpacing: 0.6 },
  sheen: { position: 'absolute', top: -80, left: 0, width: 110, height: 1000, backgroundColor: 'rgba(255,255,255,0.10)' },
  tag: { position: 'absolute', left: 14, top: 14, backgroundColor: '#fff', paddingHorizontal: 12, paddingVertical: 8, maxWidth: '75%' },
  tagT: { fontFamily: fonts.bodySemi, fontSize: 13, color: lux.ink },
  tagS: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.primary, marginTop: 2 },
  card: { position: 'absolute', backgroundColor: lux.paper, paddingVertical: 20, paddingHorizontal: 18, alignItems: 'center', borderWidth: 1, borderColor: GOLD },
  archLine: { position: 'absolute', left: 0, top: 0, borderWidth: 1, borderColor: GOLD, borderBottomWidth: 0 },
  offset: { position: 'absolute', left: 16, top: 16, borderWidth: 1.5, borderColor: GOLD },
});
