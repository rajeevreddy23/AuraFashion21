import React, { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radius, shadow } from '@/theme';
import { BackHeader, Button, IconBtn, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { useGarment } from '@/components/tryon/GarmentSummary';
import { useApp } from '@/store/useApp';
import { RETENTION, rupee } from '@/config/pricing';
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
  const unit = p && v ? p.price + v.extra : 0;
  const unitMrp = p?.mrp && v ? p.mrp + v.extra : undefined;
  const [angle, setAngle] = useState(0);
  const [showOriginal, setShowOriginal] = useState(false);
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
    if (Platform.OS === 'web' && t.resultUri && /^(https?:|blob:|data:)/.test(t.resultUri)) {
      const a = document.createElement('a');
      a.href = t.resultUri;
      a.download = 'dressmate-tryon.jpg';
      a.click();
    } else toast('Saved to your device gallery');
  };

  return (
    <Screen header={<BackHeader title="AI Virtual Try-On" right={<Icon name="auto_awesome" color={colors.gold} />} />}>
      <Row style={st.ribbon}>
        <Row gap={6}>
          <View style={st.stepNum}><T v="labelMd" color="#fff">3</T></View>
          <T v="labelLg">Step 3 of 3 • Virtual Drape Engine</T>
        </Row>
        <Row gap={4}><Icon name="bolt" size={14} color={colors.secondary} /><T v="labelMd" color={colors.secondary}>{t.mode === 'dual' ? 'Dual' : t.mode === 'design' ? 'HQ' : 'Fast'}</T></Row>
      </Row>

      <View style={[st.hero, shadow]}>
        <Photo src={resultSrc} label={t.resultUri ? '' : 'Try-on result'} icon="auto_awesome" style={{ width: '100%', aspectRatio: 3 / 4 }}>
          <Row gap={6} style={st.glass}>
            <Icon name="auto_awesome" size={14} color={colors.primary} />
            <T v="labelMd">{showOriginal ? 'Original Photo' : 'AI Virtual Try-On Complete'}</T>
          </Row>
          <IconBtn name={fav ? 'favorite' : 'favorite_border'} color={fav ? colors.maroon : colors.onSurface} bg="rgba(255,255,255,0.9)" style={{ position: 'absolute', right: 12, top: 12 }} onPress={() => setFav(!fav)} />
          <Pressable onPressIn={() => setShowOriginal(true)} onPressOut={() => setShowOriginal(false)} style={st.compare}>
            <Icon name="compare" size={16} color="#fff" />
            <T v="labelMd" color="#fff">Hold to See Original</T>
          </Pressable>
        </Photo>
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
          { i: 'splitscreen', l: 'Compare', f: () => setShowOriginal((x) => !x) },
        ].map((x) => (
          <Pressable key={x.l} onPress={x.f} style={st.tool}>
            <Icon name={x.i} size={22} color={colors.primary} />
            <T v="labelSm">{x.l}</T>
          </Pressable>
        ))}
      </Row>

      <View style={st.card}>
        <T v="headlineSm">{g.title}</T>
        {p ? <T v="bodySm" color={colors.onSurfaceVariant}>{p.color} {p.fabric}</T> : null}
        {p ? (
          <Row gap={10} style={{ marginTop: 6 }}>
            <Num v="headlineMd">{rupee(unit)}</Num>
            {unitMrp ? <Num v="bodyMd" color={colors.outline} style={{ textDecorationLine: 'line-through' }}>{rupee(unitMrp)}</Num> : null}
            {unitMrp ? <Tag label={`${Math.round((1 - unit / unitMrp) * 100)}% OFF`} color="#fff" bg={colors.maroon} /> : null}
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
            <Button title={`Buy • ${rupee(unit)}`} icon="shopping_bag" onPress={() => router.push(`/product/${p.id}`)} />
          ) : null}
          <Button title="Custom Stitching" icon="design_services" kind="outline" onPress={() => router.push({ pathname: '/custom/request', params: t.designId ? { designId: t.designId } : { productId: t.productId ?? '', variantId: t.variantId ?? '' } })} />
          {t.designId ? <Button title="Back to 3D Studio" icon="view_in_ar" kind="tonal" onPress={() => router.push('/studio/drape')} /> : null}
        </View>
      </View>

      <View style={st.vault}>
        <Icon name="lock_clock" size={22} color={colors.secondary} />
        <View style={{ flex: 1 }}>
          <T v="titleSm">Auto-delete in {left}</T>
          <T v="bodySm" color={colors.onSurfaceVariant}>This try-on image is deleted after {RETENTION.resultKeptHours} hours to protect your privacy, unless you save it.</T>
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

const st = StyleSheet.create({
  ribbon: { justifyContent: 'space-between', backgroundColor: '#fff', borderRadius: radius.base, paddingHorizontal: 12, paddingVertical: 8, marginTop: 10, borderWidth: 1, borderColor: colors.ghost },
  stepNum: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  hero: { marginTop: 12, borderRadius: radius.xl, overflow: 'hidden' },
  glass: { position: 'absolute', left: 12, top: 12, backgroundColor: 'rgba(255,255,255,0.88)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.base },
  compare: { position: 'absolute', bottom: 14, alignSelf: 'center', flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.base },
  thumb: { width: 76, height: 96, marginBottom: 4 },
  thumbCheck: { position: 'absolute', right: 4, top: 4, backgroundColor: '#fff', borderRadius: 9 },
  tools: { justifyContent: 'space-between', backgroundColor: '#fff', borderRadius: radius.lg, paddingVertical: 10, borderWidth: 1, borderColor: colors.ghost },
  tool: { flex: 1, alignItems: 'center', gap: 4 },
  card: { marginTop: 14, backgroundColor: '#fff', borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.ghost },
  vault: { marginTop: 14, flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: colors.goldSoft, borderRadius: radius.lg, padding: 14 },
});
