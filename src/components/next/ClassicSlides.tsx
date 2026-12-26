/**
 * Classic slideshow: one slide per edit (data/edits.ts), each drawn with its own slide template
 * (magazine cover, split page, triptych, mosaic or quote). Story-style progress bars, arrows, swipe,
 * and it moves on by itself until someone touches it. Every slide opens its edit page (/edit/[id]).
 * Black, white and silver, to match the Noir Classic look.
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
  const big = wide ? 46 : Math.min(34, w * 0.085);
  const head = (dark: boolean, center = false) => (
    <View style={center && { alignItems: 'center' }}>
      <Text style={[s.kick, { color: dark ? SILVER : lux.kicker }, center && { textAlign: 'center' }]}>{e.kicker}</Text>
      <Text style={[s.title, { fontSize: big, lineHeight: big * 1.08, color: dark ? '#fff' : INK }, center && { textAlign: 'center' }]}>{e.title}</Text>
      <Text style={[s.line, { color: dark ? 'rgba(255,255,255,0.8)' : MUTED }, center && { textAlign: 'center' }]}>{e.line}</Text>
    </View>
  );
  const ph = (p: Product | undefined, st: object) => <Photo src={p?.image} label={p?.title} style={[s.ph, st]} />;

  if (e.slide === 'cover') return (
    <View style={{ width: w, height: h }}>
      {wide ? (
        <Row gap={3} style={[StyleSheet.absoluteFillObject, { alignItems: 'stretch' }]}>
          {items.slice(0, 3).map((p) => <View key={p.id} style={{ flex: 1 }}>{ph(p, { flex: 1 })}</View>)}
        </Row>
      ) : ph(items[0], StyleSheet.absoluteFillObject)}
      <LinearGradient colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.7)']} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
      <View style={s.mast}><Text style={s.mastT}>DRESSMATE</Text><Text style={s.issue}>THE {e.id.toUpperCase()} ISSUE</Text></View>
      <View style={{ position: 'absolute', left: 22, right: 22, bottom: 24 }}>{head(true)}<Cta label="Open the edit" dark /></View>
    </View>
  );
  if (e.slide === 'split') return (
    <View style={{ width: w, height: h, flexDirection: 'row', backgroundColor: lux.paper }}>
      {ph(items[0], { width: w * (wide ? 0.34 : 0.44), height: h })}
      <View style={[{ flex: 1, padding: wide ? 44 : 14, justifyContent: 'center' }]}>
        {head(false)}
        <Row gap={8} style={{ marginTop: 14 }}>
          {items.slice(1, wide ? 4 : 3).map((p) => <View key={p.id}>{ph(p, { width: wide ? 92 : 52, height: wide ? 124 : 70, borderRadius: 8 })}</View>)}
        </Row>
        <Cta label="Read the story" />
      </View>
    </View>
  );
  if (e.slide === 'triptych') return (
    <View style={{ width: w, height: h, backgroundColor: lux.night }}>
      <Row gap={4} style={{ height: h * (wide ? 0.72 : 0.6), alignItems: 'stretch' }}>
        {items.slice(0, 3).map((p) => <View key={p.id} style={{ flex: 1 }}>{ph(p, { flex: 1 })}</View>)}
      </Row>
      <View style={{ flex: 1, paddingHorizontal: 22, justifyContent: 'center', alignItems: 'center' }}>
        {head(true, true)}
        {e.quote && wide ? <Text style={s.quoteSmall}>“{e.quote}”</Text> : null}
      </View>
    </View>
  );
  if (e.slide === 'mosaic') return (
    <View style={{ width: w, height: h, flexDirection: 'row', backgroundColor: '#fff' }}>
      <View style={{ flex: wide ? 1.1 : 1, padding: wide ? 40 : 18, justifyContent: 'flex-end' }}>
        {head(false)}
        <Cta label="See the gallery" />
      </View>
      <View style={{ flex: wide ? 1.3 : 1.1, flexDirection: 'row', gap: 4 }}>
        {ph(items[0], { flex: 1.2 })}
        {wide ? <View style={{ flex: 1, gap: 4 }}>{ph(items[1], { flex: 1 })}{ph(items[2], { flex: 1 })}</View> : null}
      </View>
    </View>
  );
  // quote
  return (
    <View style={{ width: w, height: h, backgroundColor: lux.night, flexDirection: wide ? 'row' : 'column' }}>
      <View style={{ flex: 1, padding: wide ? 48 : 22, justifyContent: 'center' }}>
        <Text style={[s.quoteMark]}>“</Text>
        <Text style={[s.quote, { fontSize: wide ? 34 : 22, lineHeight: wide ? 42 : 29 }]}>{e.quote ?? e.line}</Text>
        <View style={{ height: 1, backgroundColor: SILVER, width: 60, marginVertical: 16 }} />
        <Text style={[s.kick, { color: SILVER }]}>{e.kicker}</Text>
        <Text style={[s.line, { color: '#fff', fontFamily: fonts.serif, fontSize: 20, marginTop: 4 }]}>{e.title}</Text>
        <Cta label="Open the edit" dark />
      </View>
      <Row gap={4} style={[{ alignItems: 'stretch' }, wide ? { width: w * 0.46 } : { height: h * 0.34 }]}>
        {items.slice(0, wide ? 2 : 3).map((p) => <View key={p.id} style={{ flex: 1 }}>{ph(p, { flex: 1 })}</View>)}
      </Row>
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
        <Animated.View style={{ flex: 1, opacity: fade, transform: [{ scale: still ? 1 : fade.interpolate({ inputRange: [0, 1], outputRange: [1.02, 1] }) }] }}>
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
                <Row gap={3} style={{ flex: 1, alignItems: 'stretch' }}>
                  <Photo src={items[0]?.image} style={{ flex: 1 }} />
                  <View style={{ flex: 1, gap: 3 }}><Photo src={items[1]?.image} style={{ flex: 1 }} /><Photo src={items[2]?.image} style={{ flex: 1 }} /></View>
                </Row>
              ) : e.page === 'story' ? (
                <View style={{ flex: 1, gap: 3 }}>
                  <Row gap={3} style={{ flex: 1, alignItems: 'stretch' }}><Photo src={items[0]?.image} style={{ flex: 1.3 }} /><View style={s.tplText} /></Row>
                  <Row gap={3} style={{ flex: 1, alignItems: 'stretch' }}><View style={s.tplText} /><Photo src={items[1]?.image} style={{ flex: 1.3 }} /></Row>
                </View>
              ) : e.page === 'lookbook' ? (
                <Row gap={3} style={{ flex: 1, alignItems: 'stretch' }}>{items.slice(0, 3).map((p) => <Photo key={p.id} src={p.image} style={{ flex: 1 }} />)}</Row>
              ) : (
                <View style={{ flex: 1 }}>
                  <Photo src={items[0]?.image} style={StyleSheet.absoluteFill} />
                  <LinearGradient colors={['rgba(0,0,0,0.5)', 'rgba(0,0,0,0)']} style={[StyleSheet.absoluteFill, { height: '40%' }]} />
                  <Text style={s.tplMast}>DRESSMATE</Text>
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
  bars: { position: 'absolute', top: 10, left: 12, right: 12 },
  barBox: { flex: 1, paddingVertical: 4 },
  barBg: { height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.45)', overflow: 'hidden' },
  barFill: { height: 3, backgroundColor: '#fff' },
  meta: { fontFamily: fonts.bodyMedium, fontSize: 12, color: MUTED },
  tplBox: { borderRadius: 6, overflow: 'hidden', borderWidth: 1, borderColor: lux.rule, backgroundColor: lux.paper, padding: 3 },
  tplText: { flex: 1, backgroundColor: '#fff', borderRadius: 2 },
  tplMast: { position: 'absolute', top: 10, left: 0, right: 0, textAlign: 'center', fontFamily: fonts.serif, fontSize: 13, letterSpacing: 4, color: '#fff' },
  tplTag: { position: 'absolute', left: 8, bottom: 8, backgroundColor: 'rgba(17,17,17,0.85)', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  tplTagT: { fontFamily: fonts.bodySemi, fontSize: 10.5, color: '#fff', letterSpacing: 0.4 },
  tplT: { fontFamily: fonts.serif, fontSize: 17, color: INK, marginTop: 8 },
  tplS: { fontFamily: fonts.body, fontSize: 12, color: MUTED, marginTop: 1 },
});
