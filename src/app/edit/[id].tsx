/**
 * An edit page (data/edits.ts), laid out with one of four page templates:
 * - atelier: an atelier journal. A framed cover photo beside a contents list, then each piece as its own
 *   editorial spread with a large outlined number, alternating sides
 * - runway: a dark runway band of tall looks you swipe through, numbered LOOK 01, 02..., then the backstage grid
 * - swatch: a swatch book. A ribbon of round fabric swatches, then pieces on stitched cards with their colour chip
 * - portfolio: a portfolio wall in columns of different heights, with a pull quote set into the wall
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
import { kenBurns, pop, rise, sheen, slideIn } from '@/components/next/motion';

const INK = colors.onSurface;
const MUTED = colors.onSurfaceVariant;
const GOLD = colors.gold;
const LINE = lux.line;
const pad2 = (n: number) => String(n).padStart(2, '0');
const open = (p: Product) => () => router.push({ pathname: '/product/[id]', params: { id: p.id } });
const swatchOf = (p: Product) => p.variants?.find((v) => /^#/.test(v.color))?.color ?? (/^#/.test(p.color) ? p.color : lux.photo);

function ViewLink({ label = 'View the piece' }: { label?: string }) {
  return (
    <Row gap={6} style={{ marginTop: 12, alignItems: 'center' }}>
      <Text style={s.link}>{label}</Text>
      <Icon name="arrow_forward" size={14} color={INK} />
    </Row>
  );
}

type Props = { e: Edit; items: Product[]; wide: boolean; inner: number };

/* ---------- atelier journal ---------- */
function Atelier({ e, items, wide, inner }: Props) {
  const cover = items[0];
  const coverW = wide ? inner * 0.44 : inner;
  return (
    <View>
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 40 : 22, marginTop: 18 }}>
        <Pressable onPress={open(cover)} style={[s.frameOuter, { width: coverW }, rise(0)]} accessibilityRole="link" accessibilityLabel={cover.title}>
          <View style={s.frameInner}>
            <View style={{ height: coverW * 1.3, overflow: 'hidden' }}>
              <View style={[StyleSheet.absoluteFillObject, kenBurns()]}><Photo src={cover.image} label={cover.title} style={StyleSheet.absoluteFill} /></View>
              <View pointerEvents="none" style={[s.sheen, sheen(900)]} />
            </View>
          </View>
          <Text style={s.frameCap}>Plate I · {cover.title}</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <View style={slideIn(120, -24)}><Text style={s.kick}>THE ATELIER JOURNAL · {e.kicker}</Text></View>
          <View style={rise(200)}><Text style={[s.h1, { fontSize: wide ? 54 : 36, lineHeight: wide ? 58 : 40 }]}>{e.title}</Text></View>
          <View style={[s.goldRule, rise(280)]} />
          <View style={rise(340)}>
            <Text style={s.body}><Text style={s.dropCap}>{e.intro.charAt(0)}</Text>{e.intro.slice(1)}</Text>
          </View>
          <View style={[{ marginTop: 22 }, rise(440)]}>
            <Text style={s.small}>IN THIS ISSUE</Text>
            {items.map((p, i) => (
              <Pressable key={p.id} onPress={open(p)} style={s.toc} accessibilityRole="link" accessibilityLabel={`${p.title}, ${priceText(p)}`}>
                <Text style={s.tocN}>{pad2(i + 1)}</Text>
                <Text style={s.tocT} numberOfLines={1}>{p.title}</Text>
                <View style={s.tocDots} />
                <Text style={s.tocP}>{priceText(p)}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
      {items.slice(1).map((p, k) => {
        const flip = k % 2 === 1;
        const pw = wide ? inner * 0.56 : inner;
        return (
          <View key={p.id} style={[s.spread, { flexDirection: wide ? (flip ? 'row-reverse' : 'row') : 'column' }]}>
            <Pressable onPress={open(p)} style={{ width: pw }} accessibilityRole="link" accessibilityLabel={p.title}>
              <Photo src={p.image} label={p.title} style={{ height: pw * (wide ? 0.86 : 1.2), borderRadius: 2 }} />
            </Pressable>
            <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: wide ? 12 : 0, paddingTop: wide ? 0 : 14 }}>
              <Text style={[s.outlineNum, { fontSize: wide ? 96 : 64, lineHeight: wide ? 96 : 64 }]}>{pad2(k + 2)}</Text>
              <Text style={[s.h2, { fontSize: wide ? 30 : 24 }]}>{p.title}</Text>
              <Text style={s.meta}>{p.fabric} · {p.boutique}</Text>
              <Text style={s.price}>{priceText(p)}</Text>
              <Pressable onPress={open(p)} accessibilityRole="link"><ViewLink /></Pressable>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/* ---------- runway ---------- */
function Runway({ e, items, wide, inner }: Props) {
  const lw = wide ? 300 : Math.round(inner * 0.72);
  const cols = wide ? 4 : 2;
  const cw = (inner - (cols - 1) * 10) / cols;
  return (
    <View>
      <View style={[s.runway, { marginHorizontal: wide ? -32 : -16 }]}>
        <LinearGradient colors={lux.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={{ alignItems: 'center', paddingHorizontal: 20 }}>
          <View style={slideIn(0, -30)}><Text style={[s.kick, { color: LINE, textAlign: 'center' }]}>THE RUNWAY · {items.length} LOOKS</Text></View>
          <View style={pop(120)}><Text style={[s.h1, { color: '#fff', textAlign: 'center', fontSize: wide ? 56 : 36, lineHeight: wide ? 60 : 40 }]}>{e.title}</Text></View>
          <View style={rise(260)}><Text style={[s.body, { color: lux.onNightSoft, textAlign: 'center', maxWidth: 620 }]}>{e.intro}</Text></View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={lw + 14} decelerationRate="fast" contentContainerStyle={{ gap: 14, paddingHorizontal: wide ? 32 : 16, paddingTop: 26 }}>
          {items.map((p, i) => (
            <Pressable key={p.id} onPress={open(p)} style={[{ width: lw }, rise(200 + Math.min(i, 5) * 110, 40)]} accessibilityRole="link" accessibilityLabel={`Look ${i + 1}, ${p.title}`}>
              <View style={{ height: lw * 1.42, overflow: 'hidden', borderRadius: 2 }}>
                <View style={[StyleSheet.absoluteFillObject, kenBurns(i * 600, i % 2 ? -1 : 1)]}><Photo src={p.image} label={p.title} style={StyleSheet.absoluteFill} /></View>
                <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.6)']} locations={[0.6, 1]} style={StyleSheet.absoluteFill} />
                <Text style={s.lookN}>LOOK {pad2(i + 1)}</Text>
              </View>
              <View style={s.lookRule} />
              <Text style={s.lookT} numberOfLines={1}>{p.title}</Text>
              <Text style={s.lookP}>{priceText(p)}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {e.quote ? <Text style={s.runQuote}>“{e.quote}”</Text> : null}
      </View>
      <Text style={[s.kick, { marginTop: 30 }]}>BACKSTAGE</Text>
      <Text style={[s.h2, { fontSize: wide ? 28 : 22, marginBottom: 12, marginTop: 4 }]}>Every look, side by side</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {items.map((p, i) => (
          <Pressable key={p.id} onPress={open(p)} style={{ width: cw }} accessibilityRole="link" accessibilityLabel={p.title}>
            <Photo src={p.image} label={p.title} style={{ height: cw * 1.25, borderRadius: 2 }} />
            <Row gap={8} style={{ marginTop: 8, alignItems: 'baseline' }}>
              <Text style={s.tocN}>{pad2(i + 1)}</Text>
              <Text style={[s.capT, { flex: 1 }]} numberOfLines={1}>{p.title}</Text>
            </Row>
            <Text style={s.capS}>{priceText(p)}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/* ---------- swatch book ---------- */
function Swatch({ e, items, wide, inner }: Props) {
  const cols = wide ? 3 : 2;
  const cw = (inner - (cols - 1) * 14) / cols;
  const fabrics = Array.from(new Set(items.map((p) => p.fabric))).slice(0, 4);
  return (
    <View>
      <View style={[s.swHead, { padding: wide ? 34 : 20 }]}>
        <View style={slideIn(0, -24)}><Text style={s.kick}>THE SWATCH BOOK · {e.kicker}</Text></View>
        <View style={rise(120)}><Text style={[s.h1, { fontSize: wide ? 48 : 32, lineHeight: wide ? 52 : 36 }]}>{e.title}</Text></View>
        <View style={rise(220)}><Text style={s.body}>{e.intro}</Text></View>
        {fabrics.length ? <View style={rise(300)}><Text style={[s.small, { marginTop: 14 }]}>FABRICS · {fabrics.join('  ·  ').toUpperCase()}</Text></View> : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 16, paddingVertical: 20, paddingHorizontal: 4 }}>
        {items.map((p, i) => (
          <Pressable key={p.id} onPress={open(p)} style={[{ alignItems: 'center', width: 86 }, pop(i < 8 ? 150 + i * 80 : 0)]} accessibilityRole="link" accessibilityLabel={p.title}>
            <View style={s.swDisc}><Photo src={p.image} label={p.title} style={StyleSheet.absoluteFill} /></View>
            <Text style={s.swDiscT} numberOfLines={1}>No. {pad2(i + 1)}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        {items.map((p, i) => (
          <Pressable key={p.id} onPress={open(p)} style={[s.swCard, { width: cw }]} accessibilityRole="link" accessibilityLabel={`${p.title}, ${priceText(p)}`}>
            <View style={s.swStitch}>
              <Photo src={p.image} label={p.title} style={{ height: cw * 1.1, borderRadius: 4 }} />
              <View style={s.swPin}><Text style={s.swPinT}>No. {pad2(i + 1)}</Text></View>
            </View>
            <Row gap={10} style={{ marginTop: 10, alignItems: 'center' }}>
              <View style={[s.chip, { backgroundColor: swatchOf(p) }]} />
              <View style={{ flex: 1 }}>
                <Text style={s.capT} numberOfLines={1}>{p.title}</Text>
                <Text style={s.capS} numberOfLines={1}>{p.fabric}</Text>
              </View>
            </Row>
            <Row style={{ marginTop: 8, justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={[s.price, { marginTop: 0 }]}>{priceText(p)}</Text>
              <Icon name="arrow_forward" size={16} color={INK} />
            </Row>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/* ---------- portfolio wall ---------- */
const HEIGHTS = [1.5, 1.15, 1.32, 1.05, 1.45, 1.2];
function Portfolio({ e, items, wide, inner }: Props) {
  const cols = wide ? 3 : 2;
  const cw = (inner - (cols - 1) * 10) / cols;
  const boutiques = new Set(items.map((p) => p.boutique)).size;
  type Cell = { kind: 'p'; p: Product; i: number; h: number } | { kind: 'q'; h: number };
  const cells: Cell[] = items.map((p, i) => ({ kind: 'p' as const, p, i, h: HEIGHTS[i % HEIGHTS.length] }));
  cells.splice(Math.min(3, cells.length), 0, { kind: 'q', h: 0.95 });
  const columns: Cell[][] = Array.from({ length: cols }, () => []);
  const heights: number[] = Array(cols).fill(0);
  cells.forEach((c) => {
    const col = heights.indexOf(Math.min(...heights));
    columns[col].push(c);
    heights[col] += c.h;
  });
  const stats: [string | number, string][] = [[items.length, 'pieces'], [boutiques, boutiques === 1 ? 'boutique' : 'boutiques'], ['To size', 'stitched']];
  return (
    <View>
      <View style={{ marginTop: 18, marginBottom: 18 }}>
        <View style={slideIn(0, -24)}><Text style={s.kick}>THE PORTFOLIO · {e.kicker}</Text></View>
        <View style={rise(120)}><Text style={[s.h1, { fontSize: wide ? 52 : 34, lineHeight: wide ? 56 : 38 }]}>{e.title}</Text></View>
        <View style={rise(220)}><Text style={[s.body, { maxWidth: 680 }]}>{e.intro}</Text></View>
        <Row gap={0} style={[s.stats, rise(320)]}>
          {stats.map(([n, l], k) => (
            <View key={k} style={[s.stat, k > 0 && { borderLeftWidth: 1, borderLeftColor: lux.rule }]}>
              <Text style={s.statN}>{n}</Text>
              <Text style={s.statL}>{l}</Text>
            </View>
          ))}
        </Row>
      </View>
      <Row gap={10} style={{ alignItems: 'flex-start' }}>
        {columns.map((col, ci) => (
          <View key={ci} style={{ width: cw, gap: 10 }}>
            {col.map((c) => c.kind === 'q' ? (
              <View key="q" style={[s.pull, { minHeight: cw * c.h }, rise(200)]}>
                <Text style={s.pullMark}>“</Text>
                <Text style={[s.pullT, { fontSize: wide ? 24 : 18, lineHeight: wide ? 31 : 24 }]}>{e.quote ?? e.line}</Text>
                <View style={[s.goldRule, { backgroundColor: LINE }]} />
                <Text style={[s.small, { color: LINE, marginTop: 10 }]}>{e.title.toUpperCase()}</Text>
              </View>
            ) : (
              <Pressable key={c.p.id} onPress={open(c.p)} style={[{ height: cw * c.h, borderRadius: 3, overflow: 'hidden' }, rise(Math.min(c.i, 6) * 90, 30)]} accessibilityRole="link" accessibilityLabel={`${c.p.title}, ${priceText(c.p)}`}>
                <Photo src={c.p.image} label={c.p.title} style={StyleSheet.absoluteFill} />
                <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(8,12,24,0.78)']} locations={[0.55, 1]} style={StyleSheet.absoluteFill} />
                <View style={s.wallCap}>
                  <Text style={s.wallN}>{pad2(c.i + 1)}</Text>
                  <Text style={s.wallT} numberOfLines={2}>{c.p.title}</Text>
                  <Text style={s.wallP}>{priceText(c.p)}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        ))}
      </Row>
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
    : e.page === 'atelier' ? <Atelier {...props} />
    : e.page === 'runway' ? <Runway {...props} />
    : e.page === 'swatch' ? <Swatch {...props} />
    : <Portfolio {...props} />;

  return (
    <Screen header={<BackHeader title={e.title} sub={TEMPLATE_NAMES[e.page]} />} maxW={wide ? 1240 : 780}>
      <View key={e.id} onLayout={(ev) => { const w = Math.floor(ev.nativeEvent.layout.width); if (w > 0 && Math.abs(w - measured) > 1) setMeasured(w); }}>{body}</View>
      <View style={{ marginTop: 40, marginBottom: 24 }}>
        <Text style={s.kick}>MORE EDITS</Text>
        <Text style={[s.h2, { fontSize: wide ? 26 : 21, marginTop: 4 }]}>Turn the page</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingVertical: 12 }}>
          {others.map((x) => {
            const t = thumbOf(x);
            return (
              <Pressable key={x.id} onPress={() => router.replace({ pathname: '/edit/[id]', params: { id: x.id } })} style={s.more} accessibilityRole="link" accessibilityLabel={`${x.title}, ${TEMPLATE_NAMES[x.page]}`}>
                <Photo src={t?.image} label={x.title} style={{ width: 64, height: 84, borderRadius: 2 }} />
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
  small: { fontFamily: fonts.bodySemi, fontSize: 10, letterSpacing: 2, color: MUTED },
  h1: { fontFamily: fonts.serif, color: INK, marginTop: 8 },
  h2: { fontFamily: fonts.serif, color: INK },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 24, color: MUTED, marginTop: 10 },
  dropCap: { fontFamily: fonts.serif, fontSize: 46, lineHeight: 46, color: INK },
  goldRule: { width: 56, height: 2, backgroundColor: GOLD, marginTop: 16 },
  link: { fontFamily: fonts.bodySemi, fontSize: 13.5, color: INK, letterSpacing: 0.4, textDecorationLine: 'underline' },
  meta: { fontFamily: fonts.body, fontSize: 13.5, color: MUTED, marginTop: 6 },
  price: { fontFamily: fonts.bodySemi, fontSize: 15, color: INK, marginTop: 8 },
  sheen: { position: 'absolute', top: -60, left: 0, width: 90, height: 900, backgroundColor: 'rgba(255,255,255,0.14)' },
  // atelier
  frameOuter: { borderWidth: 1, borderColor: GOLD, padding: 6, backgroundColor: '#fff' },
  frameInner: { borderWidth: 1, borderColor: lux.lineSoft, padding: 6 },
  frameCap: { fontFamily: fonts.serifItalic, fontSize: 14, color: MUTED, textAlign: 'center', marginTop: 8, marginBottom: 2 },
  toc: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: lux.rule },
  tocN: { fontFamily: fonts.serif, fontSize: 16, color: GOLD, width: 24 },
  tocT: { fontFamily: fonts.bodyMedium, fontSize: 14, color: INK, flexShrink: 1 },
  tocDots: { flex: 1, minWidth: 12, borderBottomWidth: 1, borderBottomColor: lux.rule, borderStyle: 'dotted', marginTop: 6 },
  tocP: { fontFamily: fonts.bodySemi, fontSize: 13, color: INK },
  spread: { marginTop: 44, paddingTop: 34, borderTopWidth: 1, borderTopColor: lux.rule, gap: 30 },
  outlineNum: { fontFamily: fonts.serif, color: 'transparent', ...({ WebkitTextStroke: `1px ${GOLD}` } as object) },
  // runway
  runway: { paddingTop: 34, paddingBottom: 28, overflow: 'hidden', marginTop: 4 },
  lookN: { position: 'absolute', left: 12, bottom: 12, fontFamily: fonts.bodySemi, fontSize: 11, letterSpacing: 2.4, color: '#fff' },
  lookRule: { height: 1, backgroundColor: LINE, marginTop: 10, width: 36 },
  lookT: { fontFamily: fonts.serif, fontSize: 19, color: '#fff', marginTop: 8 },
  lookP: { fontFamily: fonts.body, fontSize: 13, color: lux.onNightSoft, marginTop: 2 },
  runQuote: { fontFamily: fonts.serifItalic, fontSize: 22, color: LINE, textAlign: 'center', marginTop: 26, paddingHorizontal: 20 },
  capT: { fontFamily: fonts.bodySemi, fontSize: 13.5, color: INK },
  capS: { fontFamily: fonts.body, fontSize: 12, color: MUTED, marginTop: 2 },
  // swatch
  swHead: { backgroundColor: lux.paper, borderWidth: 1, borderColor: lux.rule, borderRadius: 4, marginTop: 18, borderStyle: 'dashed' },
  swDisc: { width: 78, height: 78, borderRadius: 39, overflow: 'hidden', borderWidth: 2, borderColor: GOLD },
  swDiscT: { fontFamily: fonts.bodySemi, fontSize: 11, color: MUTED, marginTop: 6, letterSpacing: 1 },
  swCard: { backgroundColor: '#fff', borderRadius: 6, padding: 10, borderWidth: 1, borderColor: lux.rule },
  swStitch: { borderWidth: 1.5, borderColor: lux.lineSoft, borderStyle: 'dashed', borderRadius: 6, padding: 5 },
  swPin: { position: 'absolute', top: 12, left: 12, backgroundColor: lux.night, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 2 },
  swPinT: { fontFamily: fonts.bodySemi, fontSize: 10.5, color: LINE, letterSpacing: 1.2 },
  chip: { width: 26, height: 26, borderRadius: 4, borderWidth: 1, borderColor: lux.rule },
  // portfolio
  stats: { marginTop: 18, borderWidth: 1, borderColor: lux.rule, borderRadius: 4, alignSelf: 'flex-start', backgroundColor: '#fff' },
  stat: { paddingHorizontal: 18, paddingVertical: 12 },
  statN: { fontFamily: fonts.serif, fontSize: 24, color: INK },
  statL: { fontFamily: fonts.bodySemi, fontSize: 10.5, letterSpacing: 1.6, color: MUTED, marginTop: 2 },
  pull: { backgroundColor: lux.night, borderRadius: 3, padding: 18, justifyContent: 'center' },
  pullMark: { fontFamily: fonts.serif, fontSize: 56, lineHeight: 56, color: LINE },
  pullT: { fontFamily: fonts.serifItalic, color: '#fff' },
  wallCap: { position: 'absolute', left: 12, right: 12, bottom: 12 },
  wallN: { fontFamily: fonts.serif, fontSize: 15, color: LINE },
  wallT: { fontFamily: fonts.serif, fontSize: 17, lineHeight: 20, color: '#fff', marginTop: 2 },
  wallP: { fontFamily: fonts.bodyMedium, fontSize: 12, color: 'rgba(255,255,255,0.85)', marginTop: 3 },
  // more edits
  more: { width: 250, flexDirection: 'row', gap: 12, alignItems: 'center', borderWidth: 1, borderColor: lux.rule, borderRadius: 4, padding: 8, backgroundColor: '#fff' },
  moreT: { fontFamily: fonts.serif, fontSize: 17, lineHeight: 20, color: INK, marginTop: 3 },
});
