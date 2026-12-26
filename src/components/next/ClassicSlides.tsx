/**
 * Classic slideshow: one slide per edit (data/edits.ts), each drawn with its own slide template
 * (curtain, gold frame, filmstrip, diptych or monogram), with light CSS motion on the web. Story-style progress bars, arrows, swipe,
 * and it moves on by itself until someone touches it. Every slide opens its edit page (/edit/[id]).
 * Colours come from the chosen Classic palette (Pearl by default).
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, lux } from '@/theme';
import { Row } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { useWide } from '@/components/Nav';
import { useApp } from '@/store/useApp';
import { inMode, Product } from '@/data/mock';
import { Edit, EDITS, TEMPLATE_NAMES } from '@/data/edits';
import { hasPhoto, useReducedMotion } from './kit';
import { drift, kenBurns, pop, reveal, rise, sheen, slideIn } from './motion';

const INK = lux.ink;
const SILVER = lux.line;
const MUTED = colors.onSurfaceVariant;
const ND = Platform.OS !== 'web';
const SLIDE_MS = 6500;

export function useEditPieces() {
  const all = useApp((s) => s.products);
  return useMemo(() => {
    const classic = all.filter((p) => inMode(p, false) && hasPhoto(p));
    return EDITS.map((e) => ({ e, items: classic.filter(e.pick) })).filter((x) => x.items.length >= 3);
  }, [all]);
}
const openEdit = (e: Edit) => () => router.push({ pathname: '/edit/[id]', params: { id: e.id } });

function Cta({ label, dark }: { label: string; dark?: boolean }) {
  return (
    <View style={[s.cta, { backgroundColor: dark ? '#fff' : INK }]}>
      <Text style={[s.ctaT, { color: dark ? INK : '#fff' }]}>{label}</Text>
      <Icon name="arrow_forward" size={15} color={dark ? INK : '#fff'} />
    </View>
  );
}

/** One slide, laid out with the edit's slide template. */
function Slide({ e, items, w, h, wide }: { e: Edit; items: Product[]; w: number; h: number; wide: boolean }) {
  const big = wide ? 48 : Math.min(34, w * 0.085);
  const head = (dark: boolean, center = false, d = 0) => (
    <View style={center && { alignItems: 'center' }}>
      <View style={slideIn(d, -26)}><Text style={[s.kick, { color: dark ? SILVER : lux.kicker }, center && { textAlign: 'center' }]}>{e.kicker}</Text></View>
      <View style={rise(d + 120)}><Text style={[s.title, { fontSize: big, lineHeight: big * 1.08, color: dark ? '#fff' : INK }, center && { textAlign: 'center' }]}>{e.title}</Text></View>
      <View style={rise(d + 240)}><Text style={[s.line, { color: dark ? 'rgba(255,255,255,0.8)' : MUTED }, center && { textAlign: 'center' }]}>{e.line}</Text></View>
    </View>
  );
  const ph = (p: Product | undefined, st: object, zoom = 0) => (
    <View style={[s.ph, { overflow: 'hidden' }, st]}>
      <View style={[StyleSheet.absoluteFillObject, kenBurns(zoom * 700, zoom % 2 ? -1 : 1)]}><Photo src={p?.image} label={p?.title} style={StyleSheet.absoluteFill} /></View>
    </View>
  );

  // curtain: the photo opens behind two midnight panels, then a framed card rises with the title
  if (e.slide === 'curtain') return (
    <View style={{ width: w, height: h, backgroundColor: lux.night, overflow: 'hidden' }}>
      {wide ? (
        <Row gap={3} style={[StyleSheet.absoluteFillObject, { alignItems: 'stretch' }]}>
          {items.slice(0, 3).map((p, k) => <View key={p.id} style={{ flex: 1 }}>{ph(p, { flex: 1 }, k)}</View>)}
        </Row>
      ) : ph(items[0], StyleSheet.absoluteFillObject)}
      <View pointerEvents="none" style={[s.curtainL, reveal(150, '-101%')]} />
      <View pointerEvents="none" style={[s.curtainR, reveal(150, '101%')]} />
      <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(5,9,20,0.78)']} locations={[0.45, 1]} style={StyleSheet.absoluteFill} />
      <View style={[s.card, { left: wide ? 40 : 16, right: wide ? undefined : 16, bottom: wide ? 40 : 18, maxWidth: wide ? 460 : undefined }, rise(700, 40)]}>
        {head(true, false, 800)}
        <Cta label="Open the edit" dark />
      </View>
    </View>
  );
  // frame: one photo hung in a double gold frame on midnight, with a light sweeping across it
  if (e.slide === 'frame') {
    const fw = wide ? Math.min(h * 0.62, w * 0.34) : Math.min(w * 0.6, h * 0.42);
    return (
      <View style={{ width: w, height: h, backgroundColor: lux.night, flexDirection: wide ? 'row' : 'column', alignItems: 'center', justifyContent: 'center', gap: wide ? 56 : 20, padding: wide ? 40 : 18, overflow: 'hidden' }}>
        <View pointerEvents="none" style={[s.glow, drift(0, 60, 30, 9000)]} />
        <View style={[s.gFrame, pop(100)]}>
          <View style={s.gFrameIn}>
            <View style={{ width: fw, height: fw * 1.3, overflow: 'hidden' }}>
              {ph(items[0], StyleSheet.absoluteFillObject)}
              <View pointerEvents="none" style={[s.sheen, sheen(1000)]} />
            </View>
          </View>
        </View>
        <View style={{ flex: wide ? 1 : undefined, maxWidth: 440 }}>
          {head(true, !wide, 300)}
          <View style={!wide && { alignItems: 'center' }}><Cta label="Read the story" dark /></View>
        </View>
      </View>
    );
  }
  // filmstrip: frames of film slide in one after another between sprocket holes
  if (e.slide === 'filmstrip') {
    const n = wide ? 4 : 3;
    const holes = Array.from({ length: Math.ceil(w / 22) });
    return (
      <View style={{ width: w, height: h, backgroundColor: '#0B0B0D', overflow: 'hidden' }}>
        <View style={{ height: h * (wide ? 0.66 : 0.58), justifyContent: 'center' }}>
          <Row gap={8} style={s.holes}>{holes.map((_, k) => <View key={k} style={s.hole} />)}</Row>
          <Row gap={6} style={{ flex: 1, paddingHorizontal: 6, alignItems: 'stretch', marginVertical: 22 }}>
            {items.slice(0, n).map((p, k) => (
              <View key={p.id} style={[{ flex: 1 }, slideIn(120 + k * 160, 80)]}>{ph(p, { flex: 1, borderRadius: 3 }, k)}</View>
            ))}
          </Row>
          <Row gap={8} style={s.holes}>{holes.map((_, k) => <View key={k} style={s.hole} />)}</Row>
        </View>
        <View style={{ flex: 1, paddingHorizontal: 22, justifyContent: 'center', alignItems: 'center' }}>
          {head(true, true, 500)}
          {e.quote && wide ? <View style={rise(900)}><Text style={s.quoteSmall}>“{e.quote}”</Text></View> : null}
        </View>
      </View>
    );
  }
  // diptych: two photos offset and overlapping on pearl paper, with a large outlined number
  if (e.slide === 'diptych') {
    const pw = wide ? Math.min(w * 0.22, h * 0.5) : w * 0.4;
    return (
      <View style={{ width: w, height: h, backgroundColor: lux.paper, flexDirection: wide ? 'row' : 'column', overflow: 'hidden' }}>
        <View style={{ flex: wide ? 1.1 : undefined, height: wide ? undefined : h * 0.56, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={[s.ghostNum, { fontSize: wide ? 260 : 170 }, pop(0)]}>{String(items.length).padStart(2, '0')}</Text>
          <View style={{ width: pw * 1.75, height: pw * 1.45 }}>
            <View style={[s.dipA, { width: pw, height: pw * 1.3 }, rise(100, 50)]}>{ph(items[0], StyleSheet.absoluteFillObject)}</View>
            <View style={[s.dipB, { width: pw, height: pw * 1.3 }, rise(300, 80)]}>{ph(items[1], StyleSheet.absoluteFillObject, 1)}</View>
          </View>
        </View>
        <View style={{ flex: 1, padding: wide ? 40 : 18, justifyContent: 'center' }}>
          {head(false, false, 400)}
          <Cta label="Open the gallery" />
        </View>
      </View>
    );
  }
  // monogram: the edit's initial set huge in gold behind a photo in an arch
  const aw = wide ? Math.min(w * 0.26, h * 0.6) : w * 0.5;
  return (
    <View style={{ width: w, height: h, backgroundColor: lux.night, flexDirection: wide ? 'row' : 'column', alignItems: 'center', overflow: 'hidden' }}>
      <View style={{ flex: wide ? 1 : undefined, height: wide ? h : h * 0.58, width: wide ? undefined : w, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={[s.mono, { fontSize: wide ? 420 : 300, lineHeight: wide ? 420 : 300 }, pop(0)]}>{e.title.charAt(0)}</Text>
        <View style={[s.arch, { width: aw, height: aw * 1.35, borderTopLeftRadius: aw / 2, borderTopRightRadius: aw / 2 }, rise(200, 60)]}>
          {ph(items[0], StyleSheet.absoluteFillObject)}
        </View>
      </View>
      <View style={{ flex: 1, padding: wide ? 44 : 20, justifyContent: 'center', alignSelf: 'stretch' }}>
        <View style={pop(400)}><Text style={s.quoteMark}>“</Text></View>
        <View style={rise(500)}><Text style={[s.quote, { fontSize: wide ? 30 : 20, lineHeight: wide ? 38 : 26 }]}>{e.quote ?? e.line}</Text></View>
        <View style={[{ height: 1, backgroundColor: SILVER, width: 60, marginVertical: 14 }, slideIn(650, -30)]} />
        <View style={rise(750)}><Text style={[s.kick, { color: SILVER }]}>{e.kicker}</Text></View>
        <View style={rise(850)}><Text style={[s.line, { color: '#fff', fontFamily: fonts.serif, fontSize: 20, marginTop: 4 }]}>{e.title}</Text></View>
        <Cta label="Open the edit" dark />
      </View>
    </View>
  );
}

export default function ClassicSlides() {
  const edits = useEditPieces();
  const wide = useWide();
  const { width: winW } = useWindowDimensions();
  const still = useReducedMotion();
  const [w, setW] = useState(0);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const fade = useRef(new Animated.Value(1)).current;
  const bar = useRef(new Animated.Value(0)).current;
  const touched = useRef(0);
  const n = edits.length;
  const h = wide ? 460 : Math.round(Math.min(540, Math.max(420, (w || winW) * 1.18)));

  const go = (k: number) => { touched.current = Date.now(); setI(((k % n) + n) % n); };
  useEffect(() => {
    if (still) { fade.setValue(1); return; }
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: ND }).start();
  }, [i, still, fade]);
  useEffect(() => {
    bar.setValue(0);
    if (still || paused || n < 2) return;
    const a = Animated.timing(bar, { toValue: 1, duration: SLIDE_MS, easing: Easing.linear, useNativeDriver: false });
    a.start(({ finished }) => { if (finished && Date.now() - touched.current > 12000) setI((c) => (c + 1) % n); else if (finished) bar.setValue(1); });
    return () => a.stop();
  }, [i, still, paused, n, bar]);
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
    onPanResponderRelease: (_e, g) => { if (Math.abs(g.dx) > 40) { touched.current = Date.now(); setI((c) => (c + (g.dx < 0 ? 1 : n - 1)) % n); } },
  }), [n]);

  if (!n) return null;
  const cur = edits[Math.min(i, n - 1)];
  const bw = w || winW;
  return (
    <View onLayout={(e) => setW(Math.floor(e.nativeEvent.layout.width))} accessibilityLabel="The Dressmate edits">
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={s.secKick}>THE EDITS · {n} STORIES</Text>
          <Text style={[s.secH, { fontSize: wide ? 30 : 24 }]}>New classes, new stories</Text>
        </View>
        <Row gap={8}>
          <Pressable onPress={() => setPaused(!paused)} style={s.arrow} accessibilityLabel={paused ? 'Play the slides' : 'Pause the slides'}><Icon name={paused ? 'play_arrow' : 'pause'} size={18} color={INK} /></Pressable>
          <Pressable onPress={() => go(i - 1)} style={s.arrow} accessibilityLabel="Previous slide"><Icon name="chevron_left" size={20} color={INK} /></Pressable>
          <Pressable onPress={() => go(i + 1)} style={s.arrow} accessibilityLabel="Next slide"><Icon name="chevron_right" size={20} color={INK} /></Pressable>
        </Row>
      </Row>
      <View style={[s.frame, { height: h }]} {...pan.panHandlers}>
        <Animated.View key={cur.e.id} style={{ flex: 1, opacity: fade, transform: [{ scale: still ? 1 : fade.interpolate({ inputRange: [0, 1], outputRange: [1.02, 1] }) }] }}>
          <Pressable onPress={openEdit(cur.e)} style={{ flex: 1 }} accessibilityRole="link" accessibilityLabel={`${cur.e.title}. ${cur.e.line}`}>
            {bw ? <Slide e={cur.e} items={cur.items} w={bw - 2} h={h - 2} wide={wide} /> : null}
          </Pressable>
        </Animated.View>
        <Row gap={4} style={s.bars}>
          {edits.map((x, k) => (
            <Pressable key={x.e.id} onPress={() => go(k)} style={s.barBox} hitSlop={8} accessibilityLabel={`Show ${x.e.title}`}>
              <View style={s.barBg}>
                {k < i ? <View style={[s.barFill, { width: '100%' }]} /> : k === i ? <Animated.View style={[s.barFill, { width: bar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} /> : null}
              </View>
            </Pressable>
          ))}
        </Row>
      </View>
      <Row gap={8} style={{ marginTop: 10, flexWrap: 'wrap' }}>
        <Text style={s.meta}>{String(i + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}</Text>
        <Text style={s.meta}>·</Text>
        <Text style={s.meta}>Page template: {TEMPLATE_NAMES[cur.e.page]}</Text>
        <Text style={s.meta}>·</Text>
        <Text style={s.meta}>{cur.items.length} pieces</Text>
      </Row>
    </View>
  );
}

/** A rail of edit cards, each showing which page template it opens in. */
export function EditTemplates() {
  const edits = useEditPieces();
  const wide = useWide();
  const { width } = useWindowDimensions();
  const cw = wide ? 230 : Math.round(Math.min(200, Math.max(150, width * 0.44)));
  if (!edits.length) return null;
  return (
    <View>
      <Text style={s.secKick}>PAGE TEMPLATES</Text>
      <Text style={[s.secH, { fontSize: wide ? 28 : 22, marginBottom: 12 }]}>Browse by edit</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 8 }}>
        {edits.map(({ e, items }) => (
          <Pressable key={e.id} onPress={openEdit(e)} style={{ width: cw }} accessibilityRole="link" accessibilityLabel={`${e.title}, ${TEMPLATE_NAMES[e.page]}`}>
            <View style={[s.tplBox, { height: cw * 1.25 }]}>
              {e.page === 'gallery' ? (
                <View style={{ flex: 1, padding: 5, gap: 4 }}>
                  <Row gap={4} style={{ flex: 1, alignItems: 'stretch' }}><Photo src={items[0]?.image} style={{ flex: 1 }} /><Photo src={items[1]?.image} style={{ flex: 1 }} /></Row>
                  <Photo src={items[2]?.image} style={{ flex: 0.8 }} />
                </View>
              ) : e.page === 'catalogue' ? (
                <View style={{ flex: 1, padding: 6, gap: 6 }}>
                  {items.slice(0, 4).map((p, k) => (
                    <Row key={p.id} gap={6} style={{ flex: 1, alignItems: 'center' }}>
                      <Text style={s.tplNum}>{String(k + 1).padStart(2, '0')}</Text>
                      <Photo src={p.image} style={{ width: cw * 0.22, height: '100%' }} />
                      <View style={{ flex: 1, gap: 4 }}><View style={s.tplLine} /><View style={[s.tplLine, { width: '60%' }]} /></View>
                    </Row>
                  ))}
                </View>
              ) : e.page === 'cover' ? (
                <View style={[{ flex: 1 }, s.tplNight]}>
                  <Photo src={items[0]?.image} style={StyleSheet.absoluteFill} />
                  <Row gap={4} style={{ position: 'absolute', bottom: 34, alignSelf: 'center' }}>{[0, 1, 2, 3].map((k) => <View key={k} style={[s.tplDot, k === 0 && { width: 16, backgroundColor: '#fff' }]} />)}</Row>
                </View>
              ) : (
                <View style={{ flex: 1, padding: 6 }}>
                  <Text style={s.tplRoman}>I</Text>
                  <Row gap={5} style={{ flex: 1, alignItems: 'stretch' }}>{items.slice(0, 2).map((p) => <Photo key={p.id} src={p.image} style={{ flex: 1 }} />)}<View style={{ width: 14 }}><Photo src={items[2]?.image} style={{ flex: 1 }} /></View></Row>
                </View>
              )}
              <View style={s.tplTag}><Text style={s.tplTagT}>{TEMPLATE_NAMES[e.page]}</Text></View>
            </View>
            <Text style={s.tplT} numberOfLines={1}>{e.title}</Text>
            <Text style={s.tplS} numberOfLines={1}>{items.length} pieces · {e.line}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  secKick: { fontFamily: fonts.bodySemi, fontSize: 10.5, letterSpacing: 2.4, color: lux.kicker },
  secH: { fontFamily: fonts.serif, color: INK, marginTop: 4 },
  arrow: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: lux.rule, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  frame: { borderRadius: 4, overflow: 'hidden', borderWidth: 1, borderColor: SILVER, backgroundColor: lux.paper },
  ph: { backgroundColor: lux.photo },
  kick: { fontFamily: fonts.bodySemi, fontSize: 10.5, letterSpacing: 2.4 },
  title: { fontFamily: fonts.serif, marginTop: 6 },
  line: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, marginTop: 6 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', height: 42, paddingHorizontal: 18, borderRadius: 999, marginTop: 16 },
  ctaT: { fontFamily: fonts.bodySemi, fontSize: 13.5 },
  mast: { position: 'absolute', top: 30, left: 0, right: 0, alignItems: 'center' },
  mastT: { fontFamily: fonts.serif, fontSize: 30, letterSpacing: 10, color: '#fff' },
  issue: { fontFamily: fonts.bodySemi, fontSize: 9.5, letterSpacing: 3, color: SILVER, marginTop: 4 },
  quoteMark: { fontFamily: fonts.serif, fontSize: 64, lineHeight: 64, color: SILVER },
  quote: { fontFamily: fonts.serif, color: '#fff', fontStyle: 'italic' },
  quoteSmall: { fontFamily: fonts.serif, fontStyle: 'italic', fontSize: 17, color: SILVER, marginTop: 10 },
  card: { position: 'absolute', backgroundColor: 'rgba(8,12,24,0.55)', borderWidth: 1, borderColor: SILVER, padding: 20, borderRadius: 2 },
  curtainL: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '50.5%', backgroundColor: lux.night, borderRightWidth: 1, borderRightColor: SILVER },
  curtainR: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '50.5%', backgroundColor: lux.night, borderLeftWidth: 1, borderLeftColor: SILVER },
  glow: { position: 'absolute', width: 420, height: 420, borderRadius: 210, backgroundColor: 'rgba(230,207,167,0.10)', left: -80, top: -120 },
  gFrame: { borderWidth: 1, borderColor: SILVER, padding: 7 },
  gFrameIn: { borderWidth: 1, borderColor: lux.lineSoft, padding: 7, backgroundColor: 'rgba(255,255,255,0.03)' },
  sheen: { position: 'absolute', top: -60, left: 0, width: 80, height: 900, backgroundColor: 'rgba(255,255,255,0.16)' },
  holes: { height: 10, paddingHorizontal: 6, overflow: 'hidden' },
  hole: { width: 14, height: 10, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.22)' },
  ghostNum: { position: 'absolute', fontFamily: fonts.serif, color: 'transparent', ...({ WebkitTextStroke: `1px ${lux.kicker}` } as object), opacity: 0.55 },
  dipA: { position: 'absolute', left: 0, top: 0, borderWidth: 6, borderColor: '#fff', shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 8 } },
  dipB: { position: 'absolute', right: 0, bottom: 0, borderWidth: 6, borderColor: '#fff', shadowColor: '#000', shadowOpacity: 0.22, shadowRadius: 16, shadowOffset: { width: 0, height: 10 } },
  mono: { position: 'absolute', fontFamily: fonts.serif, color: 'rgba(230,207,167,0.16)' },
  arch: { overflow: 'hidden', borderWidth: 1, borderColor: SILVER },
  bars: { position: 'absolute', top: 10, left: 12, right: 12 },
  barBox: { flex: 1, paddingVertical: 4 },
  barBg: { height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.45)', overflow: 'hidden' },
  barFill: { height: 3, backgroundColor: '#fff' },
  meta: { fontFamily: fonts.bodyMedium, fontSize: 12, color: MUTED },
  tplBox: { borderRadius: 6, overflow: 'hidden', borderWidth: 1, borderColor: lux.rule, backgroundColor: lux.paper, padding: 3 },
  tplText: { flex: 1, backgroundColor: '#fff', borderRadius: 2 },
  tplNight: { backgroundColor: lux.night, alignItems: 'center', justifyContent: 'center' },
  tplQ: { fontFamily: fonts.serif, fontSize: 40, color: SILVER },
  tplDisc: { width: 30, height: 30, borderRadius: 15, overflow: 'hidden', borderWidth: 1.5, borderColor: SILVER },
  tplSw: { flex: 1, borderWidth: 1, borderStyle: 'dashed', borderColor: lux.lineSoft, padding: 3, backgroundColor: '#fff' },
  tplFrame: { flex: 1.2, borderWidth: 1, borderColor: SILVER, padding: 3, backgroundColor: '#fff' },
  tplNum: { fontFamily: fonts.serif, fontSize: 13, color: colors.gold, width: 16 },
  tplDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.5)' },
  tplRoman: { fontFamily: fonts.serif, fontSize: 40, lineHeight: 42, color: colors.gold },
  tplLine: { height: 6, borderRadius: 3, backgroundColor: lux.rule },
  tplMast: { position: 'absolute', top: 10, left: 0, right: 0, textAlign: 'center', fontFamily: fonts.serif, fontSize: 12, letterSpacing: 3, color: SILVER },
  tplTag: { position: 'absolute', left: 8, bottom: 8, backgroundColor: 'rgba(17,17,17,0.85)', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  tplTagT: { fontFamily: fonts.bodySemi, fontSize: 10.5, color: '#fff', letterSpacing: 0.4 },
  tplT: { fontFamily: fonts.serif, fontSize: 17, color: INK, marginTop: 8 },
  tplS: { fontFamily: fonts.body, fontSize: 12, color: MUTED, marginTop: 1 },
});
