/**
 * An edit page (data/edits.ts), laid out with one of four page templates:
 * - magazine: a cover photo with the masthead, the editor's note, then the pieces in a grid
 * - gallery: a gallery wall of photos in two or three columns of different heights
 * - story: one piece per page, photo and words side by side, alternating sides
 * - lookbook: a reel of tall photos you swipe through, with the piece's details under each
 * Works in both looks; the pieces come from the current look's collection.
 */
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, GENZ, lux } from '@/theme';
import { BackHeader, Row, Screen } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { ProductCard } from '@/components/shop';
import { FadeInUp } from '@/components/anim';
import { useWide } from '@/components/Nav';
import { useApp } from '@/store/useApp';
import { inMode, Product } from '@/data/mock';
import { priceText } from '@/data/price';
import { editById, EDITS, TEMPLATE_NAMES } from '@/data/edits';
import { hasPhoto } from '@/components/next/kit';

const INK = colors.onSurface;
const MUTED = colors.onSurfaceVariant;
const SILVER = lux.line;
const open = (p: Product) => () => router.push({ pathname: '/product/[id]', params: { id: p.id } });

function Piece({ p, h, i }: { p: Product; h: number; i: number }) {
  return (
    <Pressable onPress={open(p)} style={{ marginBottom: 10 }} accessibilityRole="link" accessibilityLabel={`${p.title}, ${priceText(p)}`}>
      <Photo src={p.image} label={p.title} style={{ height: h, borderRadius: 4 }} />
      <Text style={s.cap}>{String(i + 1).padStart(2, '0')} · {p.title}</Text>
      <Text style={s.capS}>{priceText(p)} · {p.boutique}</Text>
    </Pressable>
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
  const inner = Math.min(width, wide ? 1240 : 780) - (wide ? 64 : 32);
  const cols = wide ? 3 : 2;
  const others = EDITS.filter((x) => x.id !== e.id);

  const intro = (
    <View style={{ marginTop: 22, maxWidth: 720 }}>
      <Text style={s.kick}>{e.kicker}</Text>
      <Text style={[s.h1, { fontSize: wide ? 44 : 30, lineHeight: wide ? 50 : 35 }]}>{e.title}</Text>
      <Text style={s.body}>{e.intro}</Text>
      <Row gap={8} style={{ marginTop: 12, flexWrap: 'wrap' }}>
        <View style={s.tag}><Text style={s.tagT}>{TEMPLATE_NAMES[e.page]}</Text></View>
        <View style={s.tag}><Text style={s.tagT}>{items.length} pieces</Text></View>
      </Row>
    </View>
  );

  let body: React.ReactNode;
  if (e.page === 'magazine') {
    const cover = items[0];
    body = (
      <>
        <View style={wide ? { flexDirection: 'row', gap: 32, alignItems: 'center' } : undefined}>
        <View style={[s.cover, wide ? { width: 460, height: 620 } : { height: Math.round(inner * 1.35) }]}>
          <Photo src={cover?.image} label={cover?.title} style={StyleSheet.absoluteFill} />
          <LinearGradient colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.65)']} locations={[0, 0.4, 1]} style={StyleSheet.absoluteFill} />
          <Text style={s.mast}>DRESSMATE</Text>
          <Text style={s.issue}>THE {e.id.toUpperCase()} ISSUE · {new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }).toUpperCase()}</Text>
          <View style={{ position: 'absolute', left: 22, right: 22, bottom: 24 }}>
            <Text style={[s.h1, { color: '#fff', fontSize: wide ? 44 : 36, lineHeight: wide ? 48 : 40 }]}>{e.title}</Text>
            <Text style={[s.body, { color: 'rgba(255,255,255,0.85)' }]}>{e.line}</Text>
          </View>
        </View>
        <View style={wide ? { flex: 1 } : undefined}>
          {intro}
          {wide ? (
            <Row gap={12} style={{ marginTop: 22, alignItems: 'stretch' }}>
              {items.slice(1, 3).map((p) => <Pressable key={p.id} onPress={open(p)} style={{ flex: 1 }}><Photo src={p.image} label={p.title} style={{ height: 300, borderRadius: 4 }} /><Text style={s.cap}>{p.title}</Text></Pressable>)}
            </Row>
          ) : null}
        </View>
        </View>
        <View style={[s.grid, { marginTop: 22 }]}>
          {items.map((p) => <View key={p.id} style={{ width: `${100 / (wide ? 4 : 2)}%`, padding: 6 }}><ProductCard p={p} /></View>)}
        </View>
      </>
    );
  } else if (e.page === 'gallery') {
    const colsArr: Product[][] = Array.from({ length: cols }, () => []);
    items.forEach((p, k) => colsArr[k % cols].push(p));
    const cw = (inner - (cols - 1) * 10) / cols;
    body = (
      <>
        {intro}
        <Row gap={10} style={{ alignItems: 'flex-start', marginTop: 22 }}>
          {colsArr.map((c, ci) => (
            <View key={ci} style={{ flex: 1 }}>
              {c.map((p, k) => <Piece key={p.id} p={p} i={k * cols + ci} h={Math.round(cw * ((k + ci) % 2 ? 1.15 : 1.55))} />)}
            </View>
          ))}
        </Row>
      </>
    );
  } else if (e.page === 'story') {
    body = (
      <>
        {intro}
        {items.map((p, k) => (
          <FadeInUp key={p.id} style={[s.storyRow, wide && { flexDirection: k % 2 ? 'row-reverse' : 'row', alignItems: 'center', gap: 40 }]}>
            <Pressable onPress={open(p)} style={{ flex: wide ? 1 : undefined }} accessibilityRole="link" accessibilityLabel={p.title}>
              <Photo src={p.image} label={p.title} style={{ height: wide ? 520 : Math.round(inner * 1.25), borderRadius: 4 }} />
            </Pressable>
            <View style={{ flex: wide ? 1 : undefined, marginTop: wide ? 0 : 14 }}>
              <Text style={s.num}>{String(k + 1).padStart(2, '0')}</Text>
              <Text style={[s.h2, { fontSize: wide ? 32 : 24 }]}>{p.title}</Text>
              <Text style={s.body}>{p.description}</Text>
              <Row gap={10} style={{ marginTop: 10, flexWrap: 'wrap' }}>
                <Text style={s.price}>{priceText(p)}</Text>
                <Text style={s.capS}>{p.fabric} · {p.boutique}</Text>
              </Row>
              <Pressable onPress={open(p)} style={s.btn} accessibilityRole="button"><Text style={s.btnT}>View this piece</Text><Icon name="arrow_forward" size={15} color="#fff" /></Pressable>
            </View>
          </FadeInUp>
        ))}
      </>
    );
  } else {
    const rw = wide ? 360 : Math.round(inner * 0.82);
    body = (
      <>
        {intro}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={rw + 14} decelerationRate="fast" contentContainerStyle={{ gap: 14, paddingVertical: 22, paddingRight: 20 }}>
          {items.map((p, k) => (
            <Pressable key={p.id} onPress={open(p)} style={{ width: rw }} accessibilityRole="link" accessibilityLabel={p.title}>
              <Photo src={p.image} label={p.title} style={{ height: Math.round(rw * 1.5), borderRadius: 4, borderWidth: 1, borderColor: SILVER }}>
                <View style={s.reelNum}><Text style={s.reelNumT}>{k + 1} / {items.length}</Text></View>
              </Photo>
              <Text style={[s.h2, { fontSize: 20, marginTop: 10 }]}>{p.title}</Text>
              <Text style={s.capS}>{priceText(p)} · {p.fabric}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {e.quote ? <Text style={s.quote}>“{e.quote}”</Text> : null}
      </>
    );
  }

  return (
    <Screen header={<BackHeader title={e.title} sub={TEMPLATE_NAMES[e.page]} />} maxW={wide ? 1240 : 780}>
      {body}
      <View style={{ marginTop: 36, marginBottom: 20 }}>
        <Text style={s.kick}>MORE EDITS</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 10 }}>
          {others.map((x) => (
            <Pressable key={x.id} onPress={() => router.replace({ pathname: '/edit/[id]', params: { id: x.id } })} style={s.more} accessibilityRole="link">
              <Text style={s.moreT}>{x.title}</Text>
              <Text style={s.capS}>{TEMPLATE_NAMES[x.page]}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  cover: { borderRadius: 4, overflow: 'hidden', backgroundColor: lux.photo },
  mast: { position: 'absolute', top: 26, left: 0, right: 0, textAlign: 'center', fontFamily: fonts.serif, fontSize: 34, letterSpacing: 12, color: '#fff' },
  issue: { position: 'absolute', top: 70, left: 0, right: 0, textAlign: 'center', fontFamily: fonts.bodySemi, fontSize: 9.5, letterSpacing: 3, color: SILVER },
  kick: { fontFamily: fonts.bodySemi, fontSize: 10.5, letterSpacing: 2.4, color: lux.kicker },
  h1: { fontFamily: fonts.serif, color: INK, marginTop: 6 },
  h2: { fontFamily: fonts.serif, color: INK },
  body: { fontFamily: fonts.body, fontSize: 14.5, lineHeight: 22, color: MUTED, marginTop: 8 },
  tag: { borderWidth: 1, borderColor: lux.rule, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  tagT: { fontFamily: fonts.bodySemi, fontSize: 12, color: INK },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  cap: { fontFamily: fonts.bodySemi, fontSize: 13, color: INK, marginTop: 8 },
  capS: { fontFamily: fonts.body, fontSize: 12, color: MUTED, marginTop: 2 },
  storyRow: { marginTop: 34, paddingTop: 26, borderTopWidth: 1, borderTopColor: lux.rule },
  num: { fontFamily: fonts.serif, fontSize: 40, color: SILVER },
  price: { fontFamily: fonts.bodySemi, fontSize: 16, color: INK },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', height: 44, paddingHorizontal: 18, borderRadius: 999, backgroundColor: colors.primary, marginTop: 16 },
  btnT: { fontFamily: fonts.bodySemi, fontSize: 13.5, color: '#fff' },
  reelNum: { position: 'absolute', right: 10, top: 10, backgroundColor: 'rgba(17,17,17,0.8)', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  reelNumT: { fontFamily: fonts.bodySemi, fontSize: 11, color: '#fff' },
  quote: { fontFamily: fonts.serif, fontStyle: 'italic', fontSize: 22, color: INK, textAlign: 'center', marginTop: 6 },
  more: { borderWidth: 1, borderColor: lux.rule, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: '#fff' },
  moreT: { fontFamily: fonts.serif, fontSize: 16, color: INK },
});
