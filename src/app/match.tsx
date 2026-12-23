/** Style match: swipe right on what you would wear. After a few cards it names your style and ranks the shop by it. */
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, FRESH, GENZ, pal } from '@/theme';
import { BackHeader, Button, Row, Screen, toast } from '@/components/ui';
import { Photo } from '@/components/Photo';
import { useCatalogue } from '@/components/home/StoreFront';
import { useWide } from '@/components/Nav';
import { Grid } from '@/components/next/Grid';
import { hasCut, hasPhoto, Head, INK, isBundled, MUTED, Pill, Pinned, Round, useKeys, useReducedMotion } from '@/components/next/kit';
import { deckFor, picksFor, profileOf, weightsOf, whyFor } from '@/smart/taste';
import { FAMILY_INFO } from '@/smart/colour';
import { shareLink } from '@/smart/share';
import { Product } from '@/data/mock';
import { rupee } from '@/config/pricing';
import { useApp } from '@/store/useApp';
import { useShop } from '@/store/useShop';

const ND = Platform.OS !== 'web';
const WALLS = ['#C8F53B', '#FFB3C7', '#9ED8FF', '#FFD95A', '#CDBBFF', '#FFB48A'];
const NEED = 8;

function Face({ p, i }: { p: Product; i: number }) {
  return (
    <View style={s.card}>
      {GENZ && hasCut(p.image) ? <Pinned src={p.image} bg={WALLS[i % WALLS.length]} style={{ flex: 1 }} /> : <Photo src={p.image} label={p.title} style={{ flex: 1 }} />}
      <View style={s.cap}>
        <Text style={s.capT} numberOfLines={1}>{p.title}</Text>
        <Text style={s.capS}>{rupee(p.price)}</Text>
      </View>
    </View>
  );
}

export default function Match() {
  const all = useCatalogue();
  const list = useMemo(() => all.filter(hasPhoto).sort((a, b) => Number(isBundled(b)) - Number(isBundled(a))), [all]);
  const { taste, judge, unjudge, resetTaste } = useShop();
  const wish = useApp((x) => x.wishlist);
  const toggleWish = useApp((x) => x.toggleWish);
  const wide = useWide();
  const { width, height } = useWindowDimensions();
  const still = useReducedMotion();
  // the deck is dealt once, so liking a card never reshuffles the ones behind it
  const [deck, setDeck] = useState(() => deckFor(list, taste, 24));
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(() => taste.likes.length + taste.passes.length < NEED);
  const pos = useRef(new Animated.ValueXY()).current;
  const flying = useRef(false);
  const card = deck[at], next = deck[at + 1];
  const judged = taste.likes.length + taste.passes.length;

  const decide = useCallback((like: boolean) => {
    if (!card || flying.current) return;
    flying.current = true;
    const done = () => {
      judge(card.id, like);
      pos.setValue({ x: 0, y: 0 });
      setAt((n) => n + 1);
      flying.current = false;
      if (at + 1 >= deck.length) setOpen(false);
    };
    if (still) { done(); return; }
    Animated.timing(pos, { toValue: { x: like ? 620 : -620, y: 40 }, duration: 260, useNativeDriver: ND }).start(done);
  }, [card, at, deck.length, judge, pos, still]);
  const act = useRef(decide);
  act.current = decide;
  const undo = () => { const last = deck[at - 1]; if (!last || flying.current) return; unjudge(last.id); setAt(at - 1); };
  useKeys(useCallback((k: string) => { if (k === 'ArrowRight') act.current(true); if (k === 'ArrowLeft') act.current(false); }, []));
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => !flying.current && Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderMove: (_e, g) => pos.setValue({ x: g.dx, y: g.dy * 0.35 }),
    onPanResponderRelease: (_e, g) => { if (Math.abs(g.dx) > 90 || Math.abs(g.vx) > 0.6) act.current(g.dx > 0); else Animated.spring(pos, { toValue: { x: 0, y: 0 }, useNativeDriver: ND }).start(); },
    onPanResponderTerminate: () => { Animated.spring(pos, { toValue: { x: 0, y: 0 }, useNativeDriver: ND }).start(); },
  }), [pos]);

  const profile = useMemo(() => profileOf(all, taste), [all, taste]);
  const w = useMemo(() => weightsOf(all, taste), [all, taste]);
  const picks = useMemo(() => picksFor(all, taste, 16), [all, taste]);
  const again = () => { setDeck(deckFor(list, useShop.getState().taste, 24)); setAt(0); setOpen(true); };

  if (open && card) {
    const h = Math.min(wide ? 600 : 560, height - 290), cw = Math.min(width - 48, h * 0.74);
    return (
      <Screen siteFooter={false} header={<BackHeader title={GENZ ? 'Swipe your style' : 'Find your style'} sub={judged < NEED ? `${Math.max(1, NEED - judged)} more to see your style` : 'Your style is ready'} />} contentStyle={{ alignItems: 'center', paddingTop: 8, paddingBottom: 20 }}>
        <View style={{ width: cw, height: h }}>
          {next ? <View key={next.id} style={[StyleSheet.absoluteFill, { transform: [{ scale: 0.95 }, { translateY: 16 }] }]}><Face p={next} i={at + 1} /></View> : null}
          <Animated.View key={card.id} {...pan.panHandlers} style={[StyleSheet.absoluteFill, { transform: [{ translateX: pos.x }, { translateY: pos.y }, { rotate: pos.x.interpolate({ inputRange: [-300, 300], outputRange: ['-13deg', '13deg'] }) }] }, { touchAction: 'pan-y', userSelect: 'none', cursor: 'grab' } as object]} accessibilityLabel={`${card.title}, ${rupee(card.price)}`}>
            <Face p={card} i={at} />
            <Animated.View style={[s.stamp, { left: 18, borderColor: '#1E7B4F', opacity: pos.x.interpolate({ inputRange: [20, 110], outputRange: [0, 1], extrapolate: 'clamp' }) }]}><Text style={[s.stampT, { color: '#1E7B4F' }]}>Love it</Text></Animated.View>
            <Animated.View style={[s.stamp, { right: 18, borderColor: '#B3261E', opacity: pos.x.interpolate({ inputRange: [-110, -20], outputRange: [1, 0], extrapolate: 'clamp' }) }]}><Text style={[s.stampT, { color: '#B3261E' }]}>Not me</Text></Animated.View>
          </Animated.View>
        </View>
        <Row gap={18} style={{ marginTop: 30, justifyContent: 'center' }}>
          <Round icon="undo" label="Undo the last card" size={48} bg={colors.surfaceLow} fg={at ? INK : colors.outlineVariant} onPress={undo} />
          <Round icon="close" label="Not my style" size={66} bg={colors.surfaceLowest} fg="#B3261E" onPress={() => decide(false)} style={s.ring} />
          <Round icon="favorite" label="Love it" size={66} bg={colors.primary} fg="#fff" onPress={() => decide(true)} />
          <Round icon="open_in_new" label="Open this piece" size={48} bg={colors.surfaceLow} fg={INK} onPress={() => router.push(`/product/${card.id}`)} />
        </Row>
        {judged >= NEED ? <Button title="See my style" style={{ marginTop: 20 }} onPress={() => setOpen(false)} /> : <Text style={s.hint}>{wide ? 'Drag the card, or use the left and right arrow keys.' : 'Swipe right if you would wear it.'}</Text>}
      </Screen>
    );
  }

  return (
    <Screen header={<BackHeader title="Your style" />}>
      <View style={[s.result, { backgroundColor: GENZ ? (FRESH ? '#C8F53B' : pal.butter) : colors.night }]}>
        <Text style={[s.rName, { color: GENZ ? '#14141F' : '#fff', fontSize: wide ? 72 : Math.min(54, width * 0.128), lineHeight: wide ? 74 : Math.min(56, width * 0.135) }]}>{profile?.name ?? 'Still learning'}</Text>
        <Text style={[s.rLine, { color: GENZ ? '#14141F' : 'rgba(255,255,255,0.85)' }]}>{profile?.line ?? 'Like at least three pieces and we will name your style.'}</Text>
        {profile ? (
          <Row gap={16} style={{ marginTop: 20, flexWrap: 'wrap' }}>
            {profile.colours.map((f) => <Row key={f} gap={8}><View style={[s.sw, { backgroundColor: FAMILY_INFO[f].swatch }]} /><Text style={[s.rTag, { color: GENZ ? '#14141F' : '#fff' }]}>{FAMILY_INFO[f].name}</Text></Row>)}
          </Row>
        ) : null}
        {profile ? <Text style={[s.rLine, { color: GENZ ? '#14141F' : 'rgba(255,255,255,0.85)', marginTop: 14, fontSize: 14 }]}>You lean towards {profile.top.join(', ').toLowerCase()}.</Text> : null}
        <Row gap={10} style={{ marginTop: 22, flexWrap: 'wrap' }}>
          <Pill label="Swipe more" bg={GENZ ? '#14141F' : '#fff'} fg={GENZ ? '#fff' : '#111'} onPress={again} />
          {profile ? <Pill label="Share" icon="share" bg="transparent" fg={GENZ ? '#14141F' : '#fff'} line={GENZ ? '#14141F' : 'rgba(255,255,255,0.5)'} onPress={() => shareLink('My Dressmate style', '/match', `My style is ${profile.name}. ${profile.line} What is yours?`)} /> : null}
        </Row>
      </View>
      {picks.length ? (
        <View style={{ marginTop: 28 }}>
          <Head title={GENZ ? 'Picked by your swipes' : 'Chosen for your taste'} sub="Ranked on this device from what you liked." />
          <Grid items={picks} note={(p) => { const why = whyFor(p, w); return why ? <Text style={s.why}>{why}</Text> : null; }} />
        </View>
      ) : null}
      {taste.likes.length ? (
        <View style={{ marginTop: 26, gap: 10, alignItems: 'flex-start' }}>
          <Head title="You liked" />
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {taste.likes.slice(0, 16).map((id) => { const p = all.find((x) => x.id === id); return p ? <Pressable key={id} onPress={() => router.push(`/product/${id}`)} accessibilityRole="link" accessibilityLabel={p.title}><Photo src={p.image} label={p.title} rounded={10} style={{ width: 62, height: 80 }} /></Pressable> : null; })}
          </Row>
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            <Button title="Save all to wishlist" icon="favorite_border" small onPress={() => { const add = taste.likes.filter((id) => !wish.includes(id)); add.forEach(toggleWish); toast(add.length ? `${add.length} added to your wishlist` : 'They are all saved already'); }} />
            <Button title="Start over" small kind="ghost" onPress={() => { resetTaste(); setTimeout(again, 0); }} />
          </Row>
        </View>
      ) : null}
    </Screen>
  );
}
const s = StyleSheet.create({
  card: { flex: 1, borderRadius: 26, overflow: 'hidden', backgroundColor: colors.surfaceLowest, borderWidth: 1, borderColor: colors.hairline, ...(Platform.OS === 'web' ? ({ boxShadow: '0 14px 40px rgba(20,10,16,0.16)' } as object) : { elevation: 6 }) },
  cap: { paddingHorizontal: 18, paddingVertical: 14, backgroundColor: colors.surfaceLowest },
  capT: { fontFamily: GENZ ? fonts.headExtra : fonts.serif, fontSize: GENZ ? 17 : 22, lineHeight: GENZ ? 22 : 26, color: INK },
  capS: { fontFamily: fonts.bodySemi, fontSize: 14.5, color: MUTED, marginTop: 2 },
  stamp: { position: 'absolute', top: 22, borderWidth: 3, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 6, backgroundColor: 'rgba(255,255,255,0.92)', pointerEvents: 'none' },
  stampT: { fontFamily: fonts.bodyBold, fontSize: 20 },
  ring: { borderWidth: 1.5, borderColor: colors.outlineVariant },
  hint: { fontFamily: fonts.body, fontSize: 13.5, color: MUTED, marginTop: 20 },
  result: { borderRadius: 26, padding: 26, marginTop: 6 },
  rName: { fontFamily: GENZ ? fonts.display : fonts.serif, letterSpacing: GENZ ? -2.4 : -0.5 },
  rLine: { fontFamily: fonts.bodyMedium, fontSize: 16.5, lineHeight: 24, marginTop: 6, maxWidth: 520 },
  sw: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.7)' },
  rTag: { fontFamily: fonts.bodySemi, fontSize: 14 },
  why: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: MUTED, paddingHorizontal: 4, paddingBottom: 6 },
});
