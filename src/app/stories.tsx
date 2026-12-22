/** Full-screen shoppable stories. Tap the sides or use the arrow keys to move, hold to pause, Escape to close. */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { fonts, GENZ } from '@/theme';
import { Row, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { FromTop, hasCut, Jharokha, Pill, Pinned, Round, useKeys, useReducedMotion } from '@/components/next/kit';
import { Slide, useStories } from '@/smart/stories';
import { shareLink } from '@/smart/share';
import { rupee } from '@/config/pricing';
import { useApp } from '@/store/useApp';
import { useShop } from '@/store/useShop';

const MS = 6000;
const light = (hex: string) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150; };

function Art({ s, w, h }: { s: Slide; w: number; h: number }) {
  const ink = s.ink ?? (light(s.bg) ? '#14141F' : '#FFFFFF');
  const big = { fontFamily: GENZ ? fonts.display : fonts.serif, color: ink, letterSpacing: GENZ ? -2 : -0.5 };
  if (s.layout === 'words') {
    const size = Math.min(76, w * 0.158);
    return (
      <View style={{ flex: 1, backgroundColor: s.bg, justifyContent: 'center', paddingHorizontal: 28 }}>
        <Text style={[big, { fontSize: size, lineHeight: size * (GENZ ? 0.95 : 1) }]}>{s.title}</Text>
        {s.text ? <Text style={[st.text, { color: ink, fontSize: 18, lineHeight: 26, marginTop: 20 }]}>{s.text}</Text> : null}
      </View>
    );
  }
  if (s.layout === 'pinned') {
    const size = Math.min(62, w * 0.135);
    return (
      <View style={{ flex: 1, backgroundColor: s.bg }}>
        <Pinned src={s.img} bg={s.bg} style={{ position: 'absolute', left: 0, right: 0, top: h * 0.2, bottom: 96 }} scale={1.04} />
        <Text style={[big, { position: 'absolute', left: 22, right: 22, top: 84, fontSize: size, lineHeight: size * 0.95 }]}>{s.title}</Text>
        {s.text ? <Text style={[st.text, { position: 'absolute', left: 22, right: 22, top: 84 + size * 2, color: ink }]}>{s.text}</Text> : null}
      </View>
    );
  }
  if (s.layout === 'arch') {
    const aw = Math.min(w * 0.82, h * 0.44), ah = Math.min(h * 0.58, aw * 1.5), size = Math.min(54, w * 0.118);
    return (
      <View style={{ flex: 1, backgroundColor: s.bg, alignItems: 'center', paddingTop: 84 }}>
        <Jharokha w={aw} h={ah} wall={s.bg} line="#E3C48A"><FromTop src={s.img!} ratio={s.ratio ?? 2.3} shift={0.01} /></Jharokha>
        <Text style={[big, { fontSize: size, lineHeight: size, textAlign: 'center', marginTop: 16, paddingHorizontal: 20 }]}>{s.title}</Text>
        {s.text ? <Text style={[st.text, { color: ink, textAlign: 'center', marginTop: 6 }]}>{s.text}</Text> : null}
      </View>
    );
  }
  const close = s.layout === 'closeup', size = Math.min(58, w * 0.125);
  return (
    <View style={{ flex: 1, backgroundColor: s.bg }}>
      <FromTop src={s.img!} ratio={s.ratio ?? 2.3} zoom={close ? 1.7 : 1} shift={close ? 0.16 : 0.01} />
      <LinearGradient colors={[s.bg + 'AA', s.bg + '00', s.bg + '00', s.bg + 'F2']} locations={[0, 0.18, 0.5, 0.88]} style={StyleSheet.absoluteFill} />
      <View style={{ position: 'absolute', left: 22, right: 22, bottom: 112 }}>
        <Text style={[big, { color: '#fff', fontSize: size, lineHeight: size * 1.02 }]}>{s.title}</Text>
        {s.text ? <Text style={[st.text, { color: 'rgba(255,255,255,0.92)', marginTop: 8 }]}>{s.text}</Text> : null}
      </View>
    </View>
  );
}

export default function Stories() {
  const { s: start } = useLocalSearchParams<{ s?: string }>();
  const stories = useStories();
  const [pos, setPos] = useState(() => ({ a: Math.max(0, stories.findIndex((x) => x.id === start)), b: 0 }));
  const still = useReducedMotion();
  const [held, setHeld] = useState(false);
  const [paused, setPaused] = useState(false);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wish = useApp((x) => x.wishlist);
  const toggle = useApp((x) => x.toggleWish);
  const startTryOn = useApp((x) => x.startTryOn);
  const markSeen = useShop((x) => x.markSeen);
  const bar = useRef(new Animated.Value(0)).current;
  const at = useRef(0);
  const story = stories[pos.a], slide = story?.slides[pos.b];
  const stop = held || paused || still;

  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/home')), []);
  const step = useCallback((n: 1 | -1) => {
    const cur = stories[pos.a];
    if (!cur) return;
    if (n > 0) {
      if (pos.b + 1 < cur.slides.length) setPos({ a: pos.a, b: pos.b + 1 });
      else { if (pos.a + 1 < stories.length) setPos({ a: pos.a + 1, b: 0 }); else close(); }
    } else if (pos.b > 0) setPos({ a: pos.a, b: pos.b - 1 });
    else if (pos.a > 0) setPos({ a: pos.a - 1, b: 0 });
  }, [stories, pos, close]);
  const go = useRef(step);
  go.current = step;
  useKeys(useCallback((key: string) => { if (key === 'ArrowRight') go.current(1); if (key === 'ArrowLeft') go.current(-1); if (key === 'Escape') close(); }, [close]));

  const openId = story?.id;
  useEffect(() => { if (openId) markSeen(openId); }, [openId, markSeen]);
  useEffect(() => { bar.setValue(0); at.current = 0; }, [pos, bar]);
  useEffect(() => {
    if (stop) return;
    const id = bar.addListener(({ value }) => { at.current = value; });
    const a = Animated.timing(bar, { toValue: 1, duration: MS * (1 - at.current), easing: Easing.linear, useNativeDriver: false });
    a.start(({ finished }) => { if (finished) go.current(1); });
    return () => { bar.removeListener(id); a.stop(); };
  }, [pos, stop, bar]);
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => g.dy > 18 && g.dy > Math.abs(g.dx) * 1.5,
    onPanResponderRelease: (_e, g) => { if (g.dy > 90) close(); },
  })).current;

  if (!story || !slide) return <View style={{ flex: 1, backgroundColor: '#111', alignItems: 'center', justifyContent: 'center' }}><Pill label="Back to the shop" bg="#fff" fg="#111" onPress={close} /></View>;
  const stage = width >= 700;
  const h = stage ? Math.min(height - 32, 860) : height;
  const w = stage ? h * 0.56 : width;
  const p = slide.product;
  const dark = slide.layout === 'closeup' || slide.layout === 'full' ? false : light(slide.bg);
  const fg = dark ? '#14141F' : '#FFFFFF';
  const saved = !!p && wish.includes(p.id);
  const preview = (n: number) => {
    const x = stories[pos.a + n];
    if (!x || width < 1080) return <View style={{ width: width >= 1080 ? 190 : 0 }} />;
    return <Pressable onPress={() => setPos({ a: pos.a + n, b: 0 })} style={[st.side, { backgroundColor: x.bg }]} accessibilityRole="button" accessibilityLabel={`Open ${x.name}`}>{hasCut(x.cover) ? <Pinned src={x.cover} bg={x.bg} style={{ flex: 1 }} /> : <FromTop src={x.cover} ratio={x.cover.startsWith('blossom') ? 1.25 : 2.3} />}<Text style={st.sideT}>{x.name}</Text></Pressable>;
  };

  return (
    <View style={{ flex: 1, backgroundColor: stage ? '#141116' : slide.bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: stage ? 28 : 0 }}>
      {stage ? preview(-1) : null}
      {stage ? <Round icon="chevron_left" label="Previous slide" onPress={() => step(-1)} bg="rgba(255,255,255,0.14)" fg="#fff" /> : null}
      <View {...pan.panHandlers} style={{ width: w, height: h, borderRadius: stage ? 24 : 0, overflow: 'hidden', paddingTop: stage ? 0 : insets.top, backgroundColor: slide.bg }}>
        <Art s={slide} w={w} h={h} />
        <View style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
          <Pressable style={{ flex: 1 }} onPress={() => step(-1)} onLongPress={() => setHeld(true)} onPressOut={() => setHeld(false)} delayLongPress={180} accessibilityRole="button" accessibilityLabel="Previous slide" />
          <Pressable style={{ flex: 2 }} onPress={() => step(1)} onLongPress={() => setHeld(true)} onPressOut={() => setHeld(false)} delayLongPress={180} accessibilityRole="button" accessibilityLabel="Next slide" />
        </View>
        <View style={{ position: 'absolute', left: 12, right: 12, top: (stage ? 0 : insets.top) + 10, pointerEvents: 'box-none' }}>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {story.slides.map((_, i) => (
              <View key={i} style={{ flex: 1, height: 3, borderRadius: 2, overflow: 'hidden', backgroundColor: dark ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.32)' }}>
                {i < pos.b || (i === pos.b && still) ? <View style={{ flex: 1, backgroundColor: fg }} /> : i === pos.b ? <Animated.View style={{ height: 3, backgroundColor: fg, width: bar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} /> : null}
              </View>
            ))}
          </View>
          <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
            <Text style={[st.name, { color: fg }]}>{story.name}</Text>
            <Row gap={2}>
              {still ? null : <Round icon={paused ? 'play_arrow' : 'pause'} label={paused ? 'Play' : 'Pause'} bg="transparent" fg={fg} onPress={() => setPaused(!paused)} />}
              <Round icon="close" label="Close stories" bg="transparent" fg={fg} onPress={close} />
            </Row>
          </Row>
        </View>
        <View style={{ position: 'absolute', left: 14, right: 14, bottom: Math.max(18, stage ? 18 : insets.bottom + 8), pointerEvents: 'box-none' }}>
          {p ? (
            <Row gap={8}>
              <Pressable onPress={() => router.push(`/product/${p.id}`)} style={st.shop} accessibilityRole="link" accessibilityLabel={`Open ${p.title}, ${rupee(p.price)}`}>
                <Photo src={p.image} label={p.title} rounded={10} style={{ width: 46, height: 56 }} />
                <View style={{ flex: 1, minWidth: 0 }}><Text style={st.pT} numberOfLines={1}>{p.title}</Text><Text style={st.pP}>{rupee(p.price)}</Text></View>
                <Icon name="chevron_right" size={22} color="#14141A" />
              </Pressable>
              <Round size={48} icon={saved ? 'favorite' : 'favorite_border'} fg={saved ? '#C2183C' : '#14141A'} label={saved ? 'Remove from wishlist' : 'Save'} onPress={() => { toggle(p.id); toast(saved ? 'Removed from your wishlist' : 'Saved to your wishlist'); }} />
              <Round size={48} icon="checkroom" label={`Try on ${p.title}`} onPress={() => { startTryOn({ mode: 'normal', productId: p.id }); router.push('/tryon/upload'); }} />
            </Row>
          ) : (
            <Row gap={10}>
              <Pill label={slide.cta?.label ?? 'Keep going'} style={{ flex: 1, minHeight: 54 }} bg={slide.ink ?? '#fff'} fg={slide.bg} onPress={() => (slide.cta ? router.push(slide.cta.href as never) : step(1))} />
              <Round size={54} icon="share" label="Share" bg="transparent" fg={fg} onPress={() => shareLink(`${story.name} on Dressmate`, `/stories?s=${story.id}`)} />
            </Row>
          )}
        </View>
      </View>
      {stage ? <Round icon="chevron_right" label="Next slide" onPress={() => step(1)} bg="rgba(255,255,255,0.14)" fg="#fff" /> : null}
      {stage ? preview(1) : null}
    </View>
  );
}
const st = StyleSheet.create({
  text: { fontFamily: fonts.bodyMedium, fontSize: 15.5, lineHeight: 22 },
  name: { fontFamily: fonts.bodyBold, fontSize: 15 },
  shop: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 7, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.96)' },
  pT: { fontFamily: fonts.bodySemi, fontSize: 14, color: '#14141A' },
  pP: { fontFamily: fonts.bodyBold, fontSize: 14, color: '#14141A' },
  side: { width: 190, height: 330, borderRadius: 20, overflow: 'hidden', opacity: 0.55, ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {}) },
  sideT: { position: 'absolute', left: 14, bottom: 12, fontFamily: fonts.bodyBold, fontSize: 15, color: '#fff', textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 8 },
});
