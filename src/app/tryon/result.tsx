import React, { useEffect, useRef, useState } from 'react';
import { canDownload } from '@/services/paidGate';
import { PanResponder, Platform, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, radius, shadow } from '@/theme';
import { BackHeader, Button, IconBtn, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { useGarment } from '@/components/tryon/GarmentSummary';
import { useApp } from '@/store/useApp';
import { RETENTION, rupee } from '@/config/pricing';
import { NO_PRICE } from '@/data/price';
import { tryOn } from '@/services/api';

const ANGLES = ['Front Drape', 'Close-Up Zari', 'Side Flow', 'Garment Flat'];

export default function Result() {
  const t = useApp((s) => s.tryOn);
  const patch = useApp((s) => s.patchTryOn);
  const start = useApp((s) => s.startTryOn);
  const addToCart = useApp((s) => s.addToCart);
  const products = useApp((s) => s.products);
  const g = useGarment();
  const p = t.productId ? products.find((x) => x.id === t.productId) : undefined;
  const v = p ? p.variants.find((x) => x.id === t.variantId) ?? p.variants[0] : undefined;
  const unit = p && v && p.price !== undefined ? p.price + v.extra : undefined;
  const unitMrp = p?.mrp && v && unit !== undefined ? p.mrp + v.extra : undefined;
  const [angle, setAngle] = useState(0);
  const [showOriginal, setShowOriginal] = useState(false);
  const [split, setSplit] = useState(false);
  const [fav, setFav] = useState(false);
  const [left, setLeft] = useState('');

  useEffect(() => {
    const tick = () => {
      const ms = (t.resultAt ?? Date.now()) + RETENTION.resultKeptHours * 3600e3 - Date.now();
      const h = Math.max(0, Math.floor(ms / 3600e3));
      const m = Math.max(0, Math.floor((ms % 3600e3) / 60e3));
      setLeft(`${h}h ${m}m`);
    };
    tick();
    const iv = setInterval(tick, 30e3);
    return () => clearInterval(iv);
  }, [t.resultAt]);

  if (!t.resultUri && !t.photo) return <Screen header={<BackHeader title="AI Virtual Try-On" />}><T>No result yet.</T></Screen>;
  const resultSrc = showOriginal ? t.photo?.uri : t.resultUri ?? 'tryon-result';

  const download = async () => {
    if (!canDownload()) return;
    if (Platform.OS === 'web' && t.resultUri && /^(https?:|blob:|data:)/.test(t.resultUri)) {
      const a = document.createElement('a');
      a.href = t.resultUri;
      a.download = 'dressmate-tryon.jpg';
      a.click();
    } else toast('Saved to your device gallery');
  };

  return (
    <Screen header={<BackHeader title="AI Virtual Try-On" right={<Icon name="auto_awesome" color={colors.gold} />} />}>
      <View style={{ marginTop: 12 }}>
        <T v="eyebrow" color={colors.outline}>Your look · {t.mode === 'dual' ? 'Dual' : t.mode === 'design' ? 'High quality' : 'Fast'} render</T>
        <T style={{ fontFamily: fonts.serif, fontSize: 30, lineHeight: 34, color: colors.onSurface, marginTop: 2 }} numberOfLines={2}>{g.title}</T>
        <View style={{ width: 40, height: 1, backgroundColor: colors.onSurface, marginTop: 10 }} />
      </View>

      <View style={[st.hero, shadow]}>
        {split && t.photo?.uri ? (
          <BeforeAfter before={t.photo.uri} after={t.resultUri ?? 'tryon-result'} />
        ) : (
        <Photo src={resultSrc} label={t.resultUri ? '' : 'Try-on result'} icon="auto_awesome" style={{ width: '100%', aspectRatio: 3 / 4 }}>
          <Row gap={6} style={st.glass}>
            <Icon name="auto_awesome" size={14} color={colors.primary} />
            <T v="labelMd">{showOriginal ? 'Original Photo' : 'AI Virtual Try-On Complete'}</T>
          </Row>
          <IconBtn name={fav ? 'favorite' : 'favorite_border'} color={fav ? colors.maroon : colors.onSurface} bg="rgba(255,255,255,0.9)" style={{ position: 'absolute', right: 12, top: 12 }} onPress={() => setFav(!fav)} />
          <Pressable onPressIn={() => setShowOriginal(true)} onPressOut={() => setShowOriginal(false)} style={st.compare}>
            <Icon name="compare" size={16} color="#fff" />
            <T v="labelMd" color="#fff">Hold to see original</T>
          </Pressable>
        </Photo>
        )}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 12 }}>
        {ANGLES.map((a, i) => (
          <Pressable key={a} onPress={() => { setAngle(i); if (i) toast('Extra angles render with HD plan'); }} style={{ alignItems: 'center' }}>
            <Photo src={i === 0 ? resultSrc : undefined} label="" icon={i === 3 ? 'checkroom' : 'auto_awesome'} rounded={radius.md} style={[st.thumb, angle === i && { borderColor: colors.primary, borderWidth: 2 }]}>
              {angle === i ? <View style={st.thumbCheck}><Icon name="check_circle" size={16} color={colors.primary} /></View> : null}
            </Photo>
            <T v="labelSm" color={angle === i ? colors.primary : colors.onSurfaceVariant}>{a}</T>
          </Pressable>
        ))}
      </ScrollView>

      <Row style={st.tools}>
        {[
          { i: 'download', l: 'Download HD', f: download },
          { i: 'ios_share', l: 'Share Look', f: () => Share.share({ message: `My Dressmate try-on: ${g.title}` }).catch(() => toast('Share unavailable')) },
          { i: 'cached', l: 'Try Another', f: () => { start({ mode: t.mode, productId: t.productId, designId: t.designId }); router.replace('/(tabs)/shop'); } },
          { i: 'splitscreen', l: split ? 'Full view' : 'Before / after', f: () => (t.photo?.uri ? setSplit((x) => !x) : toast('No original photo to compare')) },
        ].map((x) => (
          <Pressable key={x.l} onPress={x.f} style={st.tool} accessibilityRole="button" accessibilityLabel={x.l}>
            <View style={st.toolIc}><Icon name={x.i} size={20} color="#fff" /></View>
            <T v="labelSm" numberOfLines={1}>{x.l}</T>
          </Pressable>
        ))}
      </Row>

      <View style={st.card}>
        <T style={{ fontFamily: fonts.serif, fontSize: 22, lineHeight: 26, color: colors.onSurface }}>{g.title}</T>
        {p ? <T v="bodySm" color={colors.onSurfaceVariant}>{p.color} {p.fabric}</T> : null}
        {p ? (
          <Row gap={10} style={{ marginTop: 6 }}>
            <Num v="headlineMd">{unit === undefined ? NO_PRICE : rupee(unit)}</Num>
            {unitMrp ? <Num v="bodyMd" color={colors.outline} style={{ textDecorationLine: 'line-through' }}>{rupee(unitMrp)}</Num> : null}
            {unitMrp ? <Tag label={`${Math.round((1 - unit! / unitMrp) * 100)}% OFF`} color="#fff" bg={colors.maroon} /> : null}
          </Row>
        ) : null}
        <Row gap={10} style={{ marginTop: 10, flexWrap: 'wrap' }}>
          <Tag label="AI preview — actual fit may vary" icon="info" color={colors.onSurfaceVariant} />
          {g.by ? <Tag label={g.by} icon="storefront" color={colors.secondary} bg={colors.goldSoft} /> : null}
        </Row>
        {p ? (
          <Row gap={6} style={{ marginTop: 10, flexWrap: 'wrap' }}>
            {p.tags.map((x) => <Tag key={x} label={x} icon="check_circle" color={colors.primary} bg={colors.primarySoft} />)}
          </Row>
        ) : null}
        <View style={{ gap: 10, marginTop: 14 }}>
          {p ? (
            <Button title={unit === undefined ? 'See this piece' : `Buy • ${rupee(unit)}`} icon="shopping_bag" onPress={() => router.push(`/product/${p.id}`)} />
          ) : null}
          <Button title="Custom Stitching" icon="design_services" kind="outline" onPress={() => router.push({ pathname: '/custom/request', params: t.designId ? { designId: t.designId } : { productId: t.productId ?? '', variantId: t.variantId ?? '' } })} />
          {t.designId ? <Button title="Back to 3D Studio" icon="view_in_ar" kind="tonal" onPress={() => router.push('/studio/drape')} /> : null}
        </View>
      </View>

      <View style={st.vault}>
        <Icon name="lock_clock" size={22} color="#D4D7DC" />
        <View style={{ flex: 1 }}>
          <T v="titleSm" color="#fff">Auto-delete in {left}</T>
          <T v="bodySm" color="rgba(255,255,255,0.65)">This try-on image is deleted after {RETENTION.resultKeptHours} hours to protect your privacy, unless you save it.</T>
        </View>
      </View>
      <Button
        title={t.savedToVault ? 'Saved to Private Vault' : 'Save to Private Vault'}
        icon={t.savedToVault ? 'check' : 'save'}
        kind={t.savedToVault ? 'tonal' : 'outline'}
        style={{ marginTop: 10 }}
        onPress={async () => { if (t.jobId) await tryOn.save(t.jobId); patch({ savedToVault: true }); toast('Saved to your private vault'); }}
      />
    </Screen>
  );
}

/** Before / after slider: drag the line to wipe between the original photo and the try-on. */
function BeforeAfter({ before, after }: { before: string; after: string }) {
  const [w, setW] = useState(0);
  const [x, setX] = useState(0.5);
  const wRef = useRef(0);
  const leftRef = useRef<number | null>(null);
  const box = useRef<{ measure: (cb: (x: number, y: number, w: number, h: number, px: number) => void) => void } | null>(null);
  const at = (pageX: number, locX: number) => {
    const w = wRef.current;
    if (!w) return;
    const px = leftRef.current == null ? locX : pageX - leftRef.current;
    setX(Math.min(1, Math.max(0, px / w)));
  };
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        box.current?.measure((_x, _y, _w, _h, px) => { leftRef.current = px; });
        at(e.nativeEvent.pageX, e.nativeEvent.locationX);
      },
      onPanResponderMove: (e) => at(e.nativeEvent.pageX, e.nativeEvent.locationX),
    }),
  ).current;
  return (
    <View ref={box as never} style={{ width: '100%', aspectRatio: 3 / 4 }} onLayout={(e) => { wRef.current = e.nativeEvent.layout.width; setW(e.nativeEvent.layout.width); }} {...pan.panHandlers}>
      <Photo src={after} label="" icon="auto_awesome" style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { width: w * x, overflow: 'hidden' }]}>
        <Photo src={before} label="" icon="person" style={{ width: w, height: '100%' }} />
      </View>
      <View pointerEvents="none" style={[st.splitLine, { left: w * x - 1 }]}>
        <View style={st.splitKnob}><Icon name="unfold_more" size={18} color="#000" style={{ transform: [{ rotate: '90deg' }] }} /></View>
      </View>
      <T pointerEvents="none" style={[st.splitTag, { left: 12 }]}>BEFORE</T>
      <T pointerEvents="none" style={[st.splitTag, { right: 12 }]}>AFTER</T>
    </View>
  );
}

const st = StyleSheet.create({
  splitLine: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  splitKnob: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow },
  splitTag: { position: 'absolute', top: 12, fontFamily: fonts.bodySemi, fontSize: 10, letterSpacing: 1.6, color: '#fff', backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: 'hidden' },
  toolIc: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#0A0A0A', alignItems: 'center', justifyContent: 'center' },
  ribbon: { justifyContent: 'space-between', backgroundColor: '#fff', borderRadius: radius.base, paddingHorizontal: 12, paddingVertical: 8, marginTop: 10, borderWidth: 1, borderColor: colors.ghost },
  stepNum: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  hero: { marginTop: 12, borderRadius: radius.xl, overflow: 'hidden' },
  glass: { position: 'absolute', left: 12, top: 12, backgroundColor: 'rgba(255,255,255,0.88)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.base },
  compare: { position: 'absolute', bottom: 14, alignSelf: 'center', flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.base },
  thumb: { width: 76, height: 96, marginBottom: 4 },
  thumbCheck: { position: 'absolute', right: 4, top: 4, backgroundColor: '#fff', borderRadius: 9 },
  tools: { justifyContent: 'space-between', backgroundColor: '#fff', borderRadius: radius.lg, paddingVertical: 10, borderWidth: 1, borderColor: colors.ghost },
  tool: { flex: 1, alignItems: 'center', gap: 6 },
  card: { marginTop: 14, backgroundColor: '#fff', borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.ghost },
  vault: { marginTop: 14, flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: '#0A0A0A', borderRadius: radius.lg, padding: 16 },
});
