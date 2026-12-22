/** Product page helpers: the size to pick, how to wear it, what goes with it, and a close look at the photos. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, GENZ, radius } from '@/theme';
import { Button, Row } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { ProductRail, useCatalogue } from '@/components/home/StoreFront';
import { Head, INK, MUTED, Round, Sheet, useKeys } from '@/components/next/kit';
import { adviseSize, measured } from '@/smart/size';
import { goesWith, pairingFor } from '@/smart/pairing';
import { IMAGES } from '@/data/images';
import { Product } from '@/data/mock';
import { useApp } from '@/store/useApp';
import { useShop } from '@/store/useShop';

/** Asks for bust and waist, then names the size. The numbers are the ones kept in Account. */
export function SizeFinder({ p, onPick }: { p: Product; onPick: (size: string) => void }) {
  const body = useApp((s) => s.measurements);
  const save = useApp((s) => s.setMeasurements);
  const [open, setOpen] = useState(false);
  const [unit, setUnit] = useState<'in' | 'cm'>('in');
  const show = (cm: number) => String(Math.round((unit === 'in' ? cm / 2.54 : cm) * 10) / 10);
  const [draft, setDraft] = useState<{ bust: string; waist: string } | null>(null);
  const cur = draft ?? (measured(body) ? { bust: show(body.bust), waist: show(body.waist) } : { bust: '', waist: '' });
  const cm = (v: string) => { const n = parseFloat(v); return Number.isFinite(n) ? (unit === 'in' ? n * 2.54 : n) : 0; };
  const typed = { bust: cm(cur.bust), waist: cm(cur.waist) };
  const ok = typed.bust >= 60 && typed.bust <= 170 && typed.waist >= 45 && typed.waist <= 170;
  const a = ok ? adviseSize(typed, p.sizes) : null;
  const change = (u: 'in' | 'cm') => { if (u === unit) return; const k = u === 'cm' ? 2.54 : 1 / 2.54; setDraft({ bust: String(Math.round((parseFloat(cur.bust) || 0) * k * 10) / 10 || ''), waist: String(Math.round((parseFloat(cur.waist) || 0) * k * 10) / 10 || '') }); setUnit(u); };
  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={s.find} accessibilityRole="button"><Icon name="straighten" size={18} color={colors.primary} /><Text style={s.findT}>Find my size</Text></Pressable>
      <Sheet open={open} onClose={() => setOpen(false)} title="Find my size">
        <Row gap={6} style={{ marginBottom: 12 }}>
          {(['in', 'cm'] as const).map((u) => <Pressable key={u} onPress={() => change(u)} style={[s.unit, unit === u && { backgroundColor: colors.primary }]} accessibilityRole="button" accessibilityState={{ selected: unit === u }}><Text style={[s.findT, { color: unit === u ? '#fff' : INK }]}>{u === 'in' ? 'Inches' : 'Centimetres'}</Text></Pressable>)}
        </Row>
        <Row gap={12}>
          {(['bust', 'waist'] as const).map((key) => (
            <View key={key} style={{ flex: 1 }}>
              <Text style={s.lab}>{key === 'bust' ? 'Bust, fullest part' : 'Waist, narrowest part'}</Text>
              <TextInput value={cur[key]} onChangeText={(v) => setDraft({ ...cur, [key]: v.replace(/[^\d.]/g, '').slice(0, 5) })} keyboardType="decimal-pad" accessibilityLabel={key} style={s.in} />
            </View>
          ))}
        </Row>
        <View style={s.ans} accessibilityLiveRegion="polite">
          {a ? <><Text style={s.big}>{a.size ?? 'Not in this one'}</Text><Text style={s.note}>{a.note}</Text></> : <Text style={s.note}>Enter both measurements to see your size.</Text>}
        </View>
        {a?.size ? <Button title={`Use ${a.size}`} onPress={() => { save({ bust: Math.round(typed.bust * 10) / 10, waist: Math.round(typed.waist * 10) / 10 }); onPick(a.size!); setDraft(null); setUnit('in'); setOpen(false); }} />
          : a ? <Button title="Have it stitched to you" onPress={() => { setOpen(false); router.push({ pathname: '/custom/request', params: { productId: p.id } }); }} /> : null}
        <Text style={[s.lab, { marginTop: 10 }]}>Measure over light clothes with the tape snug, not tight. We keep these in your account for next time.</Text>
      </Sheet>
    </>
  );
}

export function WearIt({ p }: { p: Product }) {
  const tips = useMemo(() => pairingFor(p), [p]);
  return (
    <View style={{ marginTop: 18 }}>
      <Head title={GENZ ? 'Style it' : 'How to wear it'} />
      {tips.map((t) => (
        <Row key={t.title} gap={14} style={s.tip}>
          <Icon name={t.icon} size={22} color={colors.primary} style={{ marginTop: 1 }} />
          <View style={{ flex: 1 }}><Text style={s.tipT}>{t.title}</Text><Text style={s.note}>{t.text}</Text></View>
        </Row>
      ))}
    </View>
  );
}

export function PairRails({ p }: { p: Product }) {
  const list = useCatalogue();
  const recent = useShop((x) => x.recent);
  const pair = useMemo(() => goesWith(p, list), [p, list]);
  const seen = useMemo(() => recent.filter((id) => id !== p.id).flatMap((id) => list.find((x) => x.id === id) ?? []).slice(0, 12), [recent, list, p.id]);
  return (
    <>
      <ProductRail title={GENZ ? 'Friends of this fit' : 'Beautiful beside it'} sub="Same occasion, colours that sit well together" items={pair} />
      {seen.length ? <ProductRail title="You also looked at" items={seen} /> : null}
    </>
  );
}

/** Full-screen photos, twice the size of the screen, so the embroidery can be read. */
export function Closer({ shots, at, onClose }: { shots: string[]; at: number | null; onClose: () => void }) {
  return <Modal visible={at !== null} animationType="fade" onRequestClose={onClose}>{at !== null ? <CloserIn shots={shots} start={at} onClose={onClose} /> : null}</Modal>;
}
function CloserIn({ shots, start, onClose }: { shots: string[]; start: number; onClose: () => void }) {
  const [i, setI] = useState(start);
  const [near, setNear] = useState(false);
  const { width, height } = useWindowDimensions();
  const go = (n: number) => { setNear(false); setI((c) => (c + n + shots.length) % shots.length); };
  useKeys((key) => { if (key === 'ArrowRight') go(1); if (key === 'ArrowLeft') go(-1); if (key === 'Escape') onClose(); });
  const src = shots[i], source = IMAGES[src] ?? { uri: src };
  const k = near ? 2.2 : 1;
  // start a close look at the middle of the garment, not at the corner of the photo
  const down = useRef<ScrollViewInstance>(null), across = useRef<ScrollViewInstance>(null);
  useEffect(() => { if (!near) return; down.current?.scrollTo({ y: height * 0.4, animated: false }); across.current?.scrollTo({ x: (width * 1.2) / 2, animated: false }); }, [near, i, width, height]);
  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <ScrollView ref={down} key={`${i}${near}`} style={{ flex: 1 }} contentContainerStyle={{ minHeight: height }}>
        <ScrollView ref={across} horizontal>
          <Pressable onPress={() => setNear(!near)} accessibilityRole="imagebutton" accessibilityLabel={near ? 'Zoom out' : 'Zoom in'}>
            <Image source={source} resizeMode="contain" style={[{ width: width * k, height: height * k }, { cursor: near ? 'zoom-out' : 'zoom-in' } as object]} />
          </Pressable>
        </ScrollView>
      </ScrollView>
      <Round icon="close" label="Close" size={48} onPress={onClose} bg="#111" fg="#fff" style={{ position: 'absolute', right: 16, top: 16 }} />
      {shots.length > 1 ? <><Round icon="chevron_left" label="Previous photo" size={48} bg="rgba(255,255,255,0.95)" onPress={() => go(-1)} style={[s.nav, { left: 12, top: height / 2 - 24 }]} /><Round icon="chevron_right" label="Next photo" size={48} bg="rgba(255,255,255,0.95)" onPress={() => go(1)} style={[s.nav, { right: 12, top: height / 2 - 24 }]} /></> : null}
    </View>
  );
}
const s = StyleSheet.create({
  find: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36 },
  findT: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.primary },
  unit: { height: 38, borderRadius: 19, paddingHorizontal: 16, justifyContent: 'center', backgroundColor: colors.surfaceLow },
  lab: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: MUTED, marginBottom: 6 },
  in: { height: 56, borderRadius: radius.md, borderWidth: 1, borderColor: colors.inputBorder, paddingHorizontal: 14, fontFamily: fonts.bodyBold, fontSize: 22, color: INK, width: '100%' },
  ans: { backgroundColor: colors.primarySoft, borderRadius: radius.lg, padding: 18, marginVertical: 14 },
  big: { fontFamily: GENZ ? fonts.display : fonts.serif, fontSize: 46, lineHeight: 50, color: INK },
  note: { fontFamily: fonts.body, fontSize: 14.5, lineHeight: 21, color: MUTED },
  tip: { alignItems: 'flex-start', paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.hairline },
  tipT: { fontFamily: fonts.bodySemi, fontSize: 14.5, color: INK },
  nav: { position: 'absolute', borderWidth: 1, borderColor: 'rgba(0,0,0,0.1)' },
});
