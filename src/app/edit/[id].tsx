/**
 * An edit page (data/edits.ts), laid out with one of four page templates. Each one is built around slides:
 * - cover: the whole edit as full-width slides, one piece per slide, with a strip of thumbnails to jump between them
 * - chapters: the edit in chapters of four, each chapter a sliding rail of tall cards under a large numeral
 * - catalogue: a split slider of the first pieces, then the full catalogue as numbered rows
 * - gallery: a framed title, a slider of the first pieces, then a gallery grid with wide feature tiles
 * Every picture is a real catalogue photo. The pieces come from the current look's collection.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, GENZ, lux } from '@/theme';
import { BackHeader, Row, Screen } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { useWide } from '@/components/Nav';
import { useApp } from '@/store/useApp';
import { inMode, Product } from '@/data/mock';
import { priceText } from '@/data/price';
import { Edit, editById, EDITS, TEMPLATE_NAMES } from '@/data/edits';
import { hasPhoto } from '@/components/next/kit';
import HeroSlider, { useSlideIndex } from '@/components/next/HeroSlider';
import { kenBurns, pop, rise, slideIn } from '@/components/next/motion';

const INK = colors.onSurface;
const MUTED = colors.onSurfaceVariant;
const GOLD = colors.gold;
const LINE = lux.line;
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
const pad2 = (n: number) => String(n).padStart(2, '0');
const open = (p: Product) => () => router.push({ pathname: '/product/[id]', params: { id: p.id } });
const meta = (p: Product) => [p.fabric, p.boutique].filter(Boolean).join(' · ');

function Btn({ label, onPress, light }: { label: string; onPress: () => void; light?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[s.btn, { backgroundColor: light ? '#fff' : INK }]}>
      <Text style={[s.btnT, { color: light ? INK : '#fff' }]}>{label}</Text>
      <Icon name="arrow_forward" size={15} color={light ? INK : '#fff'} />
    </Pressable>
  );
}

function Pic({ p, delay = 0, dir = 1 }: { p: Product; delay?: number; dir?: number }) {
  return <View style={[StyleSheet.absoluteFillObject, kenBurns(delay, dir)]}><Photo src={p.image} label={p.title} style={StyleSheet.absoluteFill} /></View>;
}

type Props = { e: Edit; items: Product[]; wide: boolean; inner: number };

/* ---------- cover slider ---------- */
function Cover({ e, items, wide, inner }: Props) {
  const list = items.slice(0, 14);
  const { i, set, every } = useSlideIndex(list.length, 6000);
  const h = wide ? 620 : Math.round(inner * 1.38);
  const slides = list.map((p, k) => ({
    key: p.id, label: p.title,
    render: () => (
      <Pressable onPress={open(p)} style={{ flex: 1, flexDirection: wide ? 'row' : 'column' }} accessibilityRole="link" accessibilityLabel={`${p.title}, ${priceText(p)}`}>
        <View style={{ flex: wide ? 1.25 : 1, overflow: 'hidden' }}>
          <Pic p={p} dir={k % 2 ? -1 : 1} />
          {!wide ? <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.82)']} locations={[0.45, 1]} style={StyleSheet.absoluteFill} /> : null}
        </View>
        <View style={wide ? [s.coverPanel, { backgroundColor: lux.night }] : s.coverOver}>
          <View style={slideIn(80, -30)}><Text style={s.kickL}>LOOK {pad2(k + 1)} / {pad2(list.length)}</Text></View>
          <View style={rise(200)}><Text style={[s.serif, { color: '#fff', fontSize: wide ? 44 : 30, lineHeight: wide ? 48 : 33, marginTop: 10 }]}>{p.title}</Text></View>
          <View style={rise(300)}><Text style={[s.meta, { color: lux.onNightSoft }]}>{meta(p)}</Text></View>
          <View style={rise(380)}><Text style={[s.price, { color: '#fff' }]}>{priceText(p)}</Text></View>
          <View style={rise(460)}><Btn label="View the piece" onPress={open(p)} light /></View>
        </View>
      </Pressable>
    ),
  }));
  return (
    <View style={{ marginTop: 14 }}>
      <HeroSlider slides={slides} height={h} index={Math.min(i, list.length - 1)} onIndex={set} every={every} label={`${e.title}, swipe through the looks`} style={{ backgroundColor: lux.night }} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 12 }}>
        {list.map((p, k) => (
          <Pressable key={p.id} onPress={() => set(k)} accessibilityRole="button" accessibilityLabel={`Show ${p.title}`} style={[s.thumb, { borderColor: k === i ? GOLD : 'transparent' }]}>
            <Photo src={p.image} label={p.title} style={{ width: 56, height: 72 }} />
          </Pressable>
        ))}
      </ScrollView>
      <View style={[{ marginTop: 18 }, wide && { flexDirection: 'row', gap: 60, alignItems: 'flex-start' }]}>
        <View style={wide && { flex: 1 }}>
          <Text style={s.kick}>{e.kicker}</Text>
          <Text style={[s.serif, { color: INK, fontSize: wide ? 52 : 34, lineHeight: wide ? 56 : 38, marginTop: 8 }]}>{e.title}</Text>
        </View>
        <View style={wide && { flex: 1 }}>
          <Text style={s.body}>{e.intro}</Text>
          {e.quote ? <Text style={s.quote}>“{e.quote}”</Text> : null}
          <Text style={[s.small, { marginTop: 14 }]}>{items.length} PIECES · STITCHED TO YOUR SIZE</Text>
        </View>
      </View>
    </View>
  );
}

/* ---------- chapters ---------- */
function Chapters({ e, items, wide, inner }: Props) {
  const chunks: Product[][] = [];
  for (let k = 0; k < items.length; k += 4) chunks.push(items.slice(k, k + 4));
  const cw = wide ? 300 : Math.round(inner * 0.72);
  return (
    <View>
      <LinearGradient colors={lux.hero as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.band, { padding: wide ? 44 : 22, marginTop: 14 }]}>
        <View style={slideIn(0)}><Text style={s.kickL}>{e.kicker}</Text></View>
        <View style={rise(120)}><Text style={[s.serif, { color: '#fff', fontSize: wide ? 56 : 36, lineHeight: wide ? 60 : 40, marginTop: 10 }]}>{e.title}</Text></View>
        <View style={rise(220)}><Text style={[s.body, { color: lux.onNightSoft, maxWidth: 620 }]}>{e.intro}</Text></View>
        <Row gap={16} style={[{ marginTop: 18, flexWrap: 'wrap' }, rise(320)]}>
          {chunks.map((c, k) => <Text key={k} style={[s.small, { color: LINE }]}>CHAPTER {ROMAN[k]} · {c.length}</Text>)}
        </Row>
      </LinearGradient>
      {chunks.map((c, k) => (
        <View key={k} style={{ marginTop: 40 }}>
          <Row gap={16} style={{ alignItems: 'flex-end' }}>
            <Text style={[s.serif, s.outline, { fontSize: wide ? 110 : 76, lineHeight: wide ? 100 : 70 }]}>{ROMAN[k]}</Text>
            <View style={{ flex: 1, paddingBottom: 8 }}>
              <Text style={s.kick}>CHAPTER {ROMAN[k]}</Text>
              <Text style={[s.serif, { color: INK, fontSize: wide ? 28 : 22, marginTop: 4 }]} numberOfLines={2}>{c[0].title}{c.length > 1 ? ` and ${c.length - 1} more` : ''}</Text>
            </View>
          </Row>
          <View style={s.ruleLine} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={cw + 14} decelerationRate="fast" contentContainerStyle={{ gap: 14, paddingTop: 16 }}>
            {c.map((p, j) => (
              <Pressable key={p.id} onPress={open(p)} style={[{ width: cw }, rise(j * 110, 30)]} accessibilityRole="link" accessibilityLabel={`${p.title}, ${priceText(p)}`}>
                <View style={{ height: cw * 1.32, overflow: 'hidden', backgroundColor: lux.photo }}>
                  <Pic p={p} delay={j * 500} dir={j % 2 ? -1 : 1} />
                  <View style={s.badge}><Text style={s.badgeT}>{pad2(k * 4 + j + 1)}</Text></View>
                </View>
                <Text style={[s.serif, { color: INK, fontSize: 19, marginTop: 10 }]} numberOfLines={1}>{p.title}</Text>
                <Row style={{ justifyContent: 'space-between', marginTop: 2 }}>
                  <Text style={s.meta} numberOfLines={1}>{p.fabric}</Text>
                  <Text style={s.priceS}>{priceText(p)}</Text>
                </Row>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ))}
    </View>
  );
}

/* ---------- catalogue ---------- */
function Catalogue({ e, items, wide, inner }: Props) {
  const top = items.slice(0, 4);
  const { i, set, every } = useSlideIndex(top.length, 5500);
  const h = wide ? 460 : Math.round(inner * 1.25);
  const slides = top.map((p, k) => ({
    key: p.id, label: p.title,
    render: () => (
      <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', backgroundColor: lux.paper }}>
        <Pressable onPress={open(p)} style={{ flex: 1, overflow: 'hidden' }} accessibilityRole="link" accessibilityLabel={p.title}><Pic p={p} /></Pressable>
        <View style={[{ padding: wide ? 40 : 18, paddingBottom: wide ? 40 : 60, justifyContent: 'center', backgroundColor: lux.paper }, wide ? { flex: 1 } : { flexShrink: 0, flexGrow: 0 }]}>
          <View style={slideIn(80, 30)}><Text style={s.kick}>NO. {pad2(k + 1)} · {e.title.toUpperCase()}</Text></View>
          <View style={rise(180)}><Text style={[s.serif, { color: INK, fontSize: wide ? 40 : 26, lineHeight: wide ? 44 : 29, marginTop: 8 }]} numberOfLines={2}>{p.title}</Text></View>
          <View style={rise(260)}><Text style={s.meta}>{meta(p)} · {priceText(p)}</Text></View>
          {wide ? <View style={rise(340)}><Btn label="View the piece" onPress={open(p)} /></View> : null}
        </View>
      </View>
    ),
  }));
  const dark = { dot: INK, dotOff: lux.rule, text: INK, chip: 'rgba(255,255,255,0.9)', chipText: INK };
  return (
    <View style={{ marginTop: 14 }}>
      <HeroSlider slides={slides} height={h} index={Math.min(i, top.length - 1)} onIndex={set} every={every} look={dark} label={`${e.title}, featured pieces`} style={{ borderWidth: 1, borderColor: lux.rule }} />
      <View style={{ marginTop: 30 }}>
        <Text style={s.kick}>THE CATALOGUE · {items.length} PIECES</Text>
        <Text style={[s.serif, { color: INK, fontSize: wide ? 44 : 30, lineHeight: wide ? 48 : 34, marginTop: 6 }]}>{e.title}</Text>
        <Text style={[s.body, { maxWidth: 680 }]}>{e.intro}</Text>
      </View>
      <View style={[{ marginTop: 18 }, wide && { flexDirection: 'row', flexWrap: 'wrap', columnGap: 40 }]}>
        {items.map((p, k) => (
          <Pressable key={p.id} onPress={open(p)} style={[s.row, wide && { width: (inner - 40) / 2 }, rise(Math.min(k, 8) * 60, 20)]} accessibilityRole="link" accessibilityLabel={`${p.title}, ${priceText(p)}`}>
            <Text style={s.rowN}>{pad2(k + 1)}</Text>
            <Photo src={p.image} label={p.title} style={{ width: 86, height: 108 }} />
            <View style={{ flex: 1 }}>
              <Text style={[s.serif, { color: INK, fontSize: 18, lineHeight: 21 }]} numberOfLines={2}>{p.title}</Text>
              <Text style={s.meta} numberOfLines={1}>{meta(p)}</Text>
              <Text style={s.priceS}>{priceText(p)}</Text>
            </View>
            <Icon name="arrow_forward" size={18} color={MUTED} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/* ---------- gallery ---------- */
function Gallery({ e, items, wide, inner }: Props) {
  const top = items.slice(0, 5);
  const { i, set, every } = useSlideIndex(top.length, 5000);
  const cols = wide ? 3 : 2;
  const gap = 10;
  const cw = Math.floor((inner - (cols - 1) * gap) / cols);
  const slides = top.map((p, k) => ({
    key: p.id, label: p.title,
    render: () => (
      <Pressable onPress={open(p)} style={{ flex: 1 }} accessibilityRole="link" accessibilityLabel={p.title}>
        <Pic p={p} dir={k % 2 ? -1 : 1} />
        <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.7)']} locations={[0.55, 1]} style={StyleSheet.absoluteFill} />
        <View style={{ position: 'absolute', left: 18, right: 18, bottom: 58 }}>
          <View style={rise(120)}><Text style={[s.serif, { color: '#fff', fontSize: wide ? 34 : 24 }]} numberOfLines={1}>{p.title}</Text></View>
          <View style={rise(220)}><Text style={[s.meta, { color: lux.onNightSoft }]}>{priceText(p)}</Text></View>
        </View>
      </Pressable>
    ),
  }));
  return (
    <View>
      <View style={[s.frameBox, { marginTop: 14, padding: wide ? 40 : 22 }]}>
        <View style={s.frameIn} pointerEvents="none" />
        <View style={pop(0)}><Text style={[s.kick, { textAlign: 'center' }]}>THE GALLERY · {e.kicker}</Text></View>
        <View style={rise(120)}><Text style={[s.serif, { color: INK, textAlign: 'center', fontSize: wide ? 56 : 34, lineHeight: wide ? 60 : 38, marginTop: 10 }]}>{e.title}</Text></View>
        <View style={rise(220)}><Text style={[s.body, { textAlign: 'center', alignSelf: 'center', maxWidth: 620 }]}>{e.intro}</Text></View>
      </View>
      <View style={{ marginTop: 18 }}>
        <HeroSlider slides={slides} height={wide ? 560 : Math.round(inner * 1.1)} index={Math.min(i, top.length - 1)} onIndex={set} every={every} label={`${e.title}, featured pieces`} style={{ backgroundColor: lux.night }} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap, marginTop: 22 }}>
        {items.map((p, k) => {
          const feature = k % 5 === 4;
          const w = feature ? inner : cw;
          return (
            <Pressable key={p.id} onPress={open(p)} style={[{ width: w }, rise(Math.min(k, 8) * 70, 24)]} accessibilityRole="link" accessibilityLabel={`${p.title}, ${priceText(p)}`}>
              <View style={{ height: feature ? (wide ? 460 : inner * 0.75) : cw * 1.18, overflow: 'hidden', backgroundColor: lux.photo }}>
                <Photo src={p.image} label={p.title} style={StyleSheet.absoluteFill} />
                {feature ? (
                  <>
                    <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.72)']} locations={[0.5, 1]} style={StyleSheet.absoluteFill} />
                    <View style={{ position: 'absolute', left: 16, bottom: 16, right: 16 }}>
                      <Text style={s.kickL}>FEATURED · NO. {pad2(k + 1)}</Text>
                      <Text style={[s.serif, { color: '#fff', fontSize: wide ? 32 : 24, marginTop: 4 }]} numberOfLines={1}>{p.title}</Text>
                      <Text style={[s.meta, { color: lux.onNightSoft }]}>{priceText(p)}</Text>
                    </View>
                  </>
                ) : null}
              </View>
              {!feature ? (
                <View style={{ marginTop: 8, marginBottom: 6 }}>
                  <Text style={s.capT} numberOfLines={1}>{p.title}</Text>
                  <Text style={s.capS}>{priceText(p)}</Text>
                </View>
              ) : <View style={{ height: 8 }} />}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function EditPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const e = editById(id) ?? EDITS[0];
  const all = useApp((x) => x.products);
  const wide = useWide();
  const { width } = useWindowDimensions();
  const items = useMemo(() => {
    const mine = all.filter((p) => hasPhoto(p) && e.pick(p));
    const here = mine.filter((p) => inMode(p, GENZ));
    return here.length >= 3 ? here : mine;
  }, [all, e]);
  // Measure the real column: the window width also counts the scrollbar, which made grids wrap to one card a row.
  const [measured, setMeasured] = useState(0);
  const inner = measured || Math.min(width, wide ? 1240 : 780) - (wide ? 64 : 32);
  const others = EDITS.filter((x) => x.id !== e.id);
  const thumbOf = (x: Edit) => all.find((p) => hasPhoto(p) && x.pick(p));

  const props = { e, items, wide, inner };
  const body = !items.length ? <Text style={[s.body, { marginTop: 24 }]}>The pieces for this edit are on their way.</Text>
    : e.page === 'cover' ? <Cover {...props} />
    : e.page === 'chapters' ? <Chapters {...props} />
    : e.page === 'catalogue' ? <Catalogue {...props} />
    : <Gallery {...props} />;

  return (
    <Screen header={<BackHeader title={e.title} sub={TEMPLATE_NAMES[e.page]} />} maxW={wide ? 1240 : 780}>
      <View key={e.id} onLayout={(ev) => { const w = Math.floor(ev.nativeEvent.layout.width); if (w > 0 && Math.abs(w - measured) > 1) setMeasured(w); }}>{body}</View>
      <View style={{ marginTop: 40, marginBottom: 24 }}>
        <Text style={s.kick}>MORE EDITS</Text>
        <Text style={[s.serif, { color: INK, fontSize: wide ? 26 : 21, marginTop: 4 }]}>Turn the page</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingVertical: 12 }}>
          {others.map((x) => {
            const t = thumbOf(x);
            return (
              <Pressable key={x.id} onPress={() => router.replace({ pathname: '/edit/[id]', params: { id: x.id } })} style={s.more} accessibilityRole="link" accessibilityLabel={`${x.title}, ${TEMPLATE_NAMES[x.page]}`}>
                <Photo src={t?.image} label={x.title} style={{ width: 64, height: 84 }} />
                <View style={{ flex: 1 }}>
                  <Text style={s.small}>{TEMPLATE_NAMES[x.page].toUpperCase()}</Text>
                  <Text style={s.moreT} numberOfLines={2}>{x.title}</Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  kick: { fontFamily: fonts.bodySemi, fontSize: 10.5, letterSpacing: 2.4, color: lux.kicker },
  kickL: { fontFamily: fonts.bodySemi, fontSize: 10.5, letterSpacing: 2.4, color: LINE },
  small: { fontFamily: fonts.bodySemi, fontSize: 10, letterSpacing: 2, color: MUTED },
  serif: { fontFamily: fonts.serif },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 24, color: MUTED, marginTop: 10 },
  quote: { fontFamily: fonts.serifItalic, fontSize: 20, lineHeight: 26, color: INK, marginTop: 14 },
  meta: { fontFamily: fonts.body, fontSize: 13, color: MUTED, marginTop: 4 },
  price: { fontFamily: fonts.bodySemi, fontSize: 16, marginTop: 8 },
  priceS: { fontFamily: fonts.bodySemi, fontSize: 13.5, color: INK, marginTop: 4 },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', height: 42, paddingHorizontal: 18, marginTop: 14 },
  btnT: { fontFamily: fonts.bodyBold, fontSize: 13, letterSpacing: 0.5 },
  coverPanel: { flex: 1, padding: 44, justifyContent: 'center' },
  coverOver: { position: 'absolute', left: 18, right: 18, bottom: 58 },
  thumb: { borderWidth: 2, padding: 2 },
  band: { overflow: 'hidden' },
  outline: { color: 'transparent', ...({ WebkitTextStroke: `1px ${GOLD}` } as object) },
  ruleLine: { height: 1, backgroundColor: lux.rule, marginTop: 4 },
  badge: { position: 'absolute', left: 10, top: 10, backgroundColor: lux.night, paddingHorizontal: 8, paddingVertical: 3 },
  badgeT: { fontFamily: fonts.bodySemi, fontSize: 11, color: LINE, letterSpacing: 1.2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: lux.rule },
  rowN: { fontFamily: fonts.serif, fontSize: 22, color: GOLD, width: 30 },
  frameBox: { borderWidth: 1, borderColor: GOLD, backgroundColor: lux.paper },
  frameIn: { position: 'absolute', left: 6, right: 6, top: 6, bottom: 6, borderWidth: 1, borderColor: lux.lineSoft },
  capT: { fontFamily: fonts.bodySemi, fontSize: 13.5, color: INK },
  capS: { fontFamily: fonts.body, fontSize: 12.5, color: MUTED, marginTop: 2 },
  more: { width: 250, flexDirection: 'row', gap: 12, alignItems: 'center', borderWidth: 1, borderColor: lux.rule, padding: 8, backgroundColor: '#fff' },
  moreT: { fontFamily: fonts.serif, fontSize: 17, color: INK, marginTop: 3 },
});
