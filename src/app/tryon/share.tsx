/**
 * "Try Any Dress" — a dress from outside the app:
 *   • shared into Dressmate from any shopping app, Instagram or the gallery (Share → Dressmate), or
 *   • a pasted shopping link, or
 *   • a screenshot / photo from the gallery.
 * The dress is checked for free (quality, colours, detail level) BEFORE the user pays, then goes through the
 * normal try-on payment (wallet or one-time UPI/card). It stays private and is deleted after 24 hours.
 */
import React, { useEffect, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as Clipboard from 'expo-clipboard';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Chip, Field, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useApp } from '@/store/useApp';
import { RETENTION, rupee } from '@/config/pricing';
import { DressAnalysis, garmentsApi } from '@/services/backend';
import { cleanText, safeHttpsUrl, sanitizeImage } from '@/services/security';

const CATS = ['Lehenga', 'Saree', 'Kurti', 'Gown', 'Salwar', 'Western'];
type Mode = 'quick' | 'normal' | 'dual' | 'hd';
const firstUrl = (t?: string) => (t?.match(/https?:\/\/[^\s"'<>]+/) || [])[0];

export default function ShareDress() {
  const params = useLocalSearchParams<{ url?: string; text?: string; image?: string }>();
  const start = useApp((s) => s.startTryOn);
  const prices = useApp((s) => s.prices);
  const [link, setLink] = useState('');
  const [img, setImg] = useState<string | undefined>();
  const [assetId, setAssetId] = useState<string | undefined>();
  const [title, setTitle] = useState('');
  const [site, setSite] = useState('');
  const [price, setPrice] = useState<number | null>(null);
  const [from, setFrom] = useState('');
  const [analysis, setAnalysis] = useState<DressAnalysis | undefined>();
  const [cat, setCat] = useState('Lehenga');
  const [mode, setMode] = useState<Mode>('normal');
  const [busy, setBusy] = useState<'link' | 'image' | null>(null);
  const [note, setNote] = useState('');

  const applyAnalysis = (a?: DressAnalysis) => {
    setAnalysis(a);
    if (a?.recommended_mode === 'tryon_hd') setMode('hd');
  };

  const importLink = async (raw?: string) => {
    const safe = safeHttpsUrl(raw ?? link);
    if (!safe) return toast('Paste a public https:// link');
    setLink(safe);
    setNote('');
    setBusy('link');
    try {
      const r = await garmentsApi.importLink(safe);
      setTitle(r.title); setSite(r.site ?? ''); setPrice(r.price ?? null); setAssetId(r.assetId);
      setFrom(`From ${r.site ?? 'link'}`);
      if (r.imageUrl) setImg(r.imageUrl);
      applyAnalysis(r.analysis);
      if (!r.imageUrl) setNote(r.note || 'This link did not bring a picture of the dress. Add a screenshot of it instead.');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not open that link — upload a screenshot instead');
    } finally {
      setBusy(null);
    }
  };

  const useImage = async (uri: string, meta?: { width?: number | null; height?: number | null; fileSize?: number; mimeType?: string }) => {
    setBusy('image');
    try {
      const clean = await sanitizeImage(uri, meta as never);
      setImg(clean);
      const r = await garmentsApi.uploadScreenshot(clean, meta);
      setAssetId(r.assetId);
      applyAnalysis(r.analysis);
      setTitle((t) => t || 'My shared dress');
      setFrom((f) => f || 'From your gallery');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not use that image');
    } finally {
      setBusy(null);
    }
  };

  // shared into the app from another app (see ShareIntentRouter in app/_layout.tsx)
  useEffect(() => {
    const u = params.url || firstUrl(params.text);
    if (u) importLink(u);
    else if (params.image) { setFrom('Shared from another app'); useImage(params.image); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.url, params.text, params.image]);

  const paste = async () => {
    try {
      const txt = await Clipboard.getStringAsync();
      const u = firstUrl(txt) ?? txt;
      if (!u) return toast('Clipboard is empty');
      setLink(u);
      importLink(u);
    } catch { toast('Paste not allowed — type or long-press to paste'); }
  };
  const gallery = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    useImage(a.uri, { width: a.width, height: a.height, fileSize: a.fileSize, mimeType: a.mimeType });
  };

  const ready = !!img && !busy;
  const modes: { k: Mode; label: string; sub: string }[] = [
    { k: 'quick', label: 'Quick preview', sub: 'Fast, lower detail' },
    { k: 'normal', label: 'Standard', sub: 'Prints & plain fabrics' },
    { k: 'hd', label: 'HD', sub: 'Zari, sequins, mirror work' },
    { k: 'dual', label: 'Two people', sub: 'Couple or family' },
  ];
  const rec = analysis?.recommended_mode === 'tryon_hd' ? 'hd' : analysis ? 'normal' : null;

  return (
    <Screen
      header={<BackHeader title="Try Any Dress" sub="Links, screenshots, shared posts" />}
      footer={
        <View>
          <Button
            title={ready ? `Try it on • ${rupee(prices[mode].price)}` : busy === 'link' ? 'Reading the link…' : 'Add a dress to try it on'}
            disabled={!ready}
            onPress={() => {
              start({ mode, shared: { uri: img, link: safeHttpsUrl(link) ?? undefined, category: cat, title: cleanText(title, 60) || 'Shared dress', assetId, site, price } });
              router.push('/tryon/upload');
            }}
          />
          <T v="labelSm" color={colors.onSurfaceVariant} style={{ textAlign: 'center', marginTop: 6 }}>You pay on the next step • deleted after {RETENTION.resultKeptHours} hours • only you can see it</T>
        </View>
      }
    >
      <T v="eyebrow" color={colors.onSurfaceVariant} style={{ marginTop: 14 }}>1 · Bring the dress</T>

      <View style={st.block}>
        <T v="titleSm">Paste a link from any app or store</T>
        <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 2 }}>Copy the product link in any shopping app, then paste it here. We show the dress and check it for free.</T>
        <Field
          style={{ marginTop: 10 }}
          icon="link"
          placeholder="Paste a product link"
          value={link}
          onChangeText={(t) => { const u = firstUrl(t); setLink(t); if (u && t.length - link.length > 8) importLink(u); }}
          autoCapitalize="none"
          onSubmitEditing={() => importLink()}
          right={<Button title={link ? 'Check' : 'Paste'} small kind="tonal" loading={busy === 'link'} onPress={link ? () => importLink() : paste} />}
        />
        {busy === 'link' ? <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 8 }}>Opening the page and looking for the dress…</T> : null}
        {note && !img ? (
          <Row gap={8} style={{ marginTop: 10, alignItems: 'flex-start' }}>
            <Icon name="info_outline" size={18} color={colors.secondary} />
            <T v="bodySm" color={colors.onSurface} style={{ flex: 1 }}>{note}{site ? ` (${site})` : ''}</T>
          </Row>
        ) : null}
        <View style={st.rule} />
        <Pressable onPress={gallery} style={st.row} accessibilityRole="button">
          <Icon name="photo_library" size={22} color={colors.onSurface} />
          <View style={{ flex: 1 }}>
            <T v="titleSm">Choose from gallery</T>
            <T v="bodySm" color={colors.onSurfaceVariant}>A screenshot or photo of the dress</T>
          </View>
          {busy === 'image' ? <T v="labelMd" color={colors.onSurfaceVariant}>Checking…</T> : <Icon name="chevron_right" color={colors.outline} />}
        </Pressable>
        <View style={st.rule} />
        <View style={st.row}>
          <Icon name="ios_share" size={22} color={colors.onSurface} />
          <View style={{ flex: 1 }}>
            <T v="titleSm">Share from another app</T>
            <T v="bodySm" color={colors.onSurfaceVariant}>
              In any shopping app, Instagram or Photos, tap Share and pick Dressmate. The dress opens here.
              {Platform.OS === 'web' ? ' (Phone app only.)' : ''}
            </T>
          </View>
        </View>
      </View>

      {img ? (
        <>
          <T v="eyebrow" color={colors.onSurfaceVariant} style={{ marginTop: 20 }}>2 · Dress check (free)</T>
          <View style={st.block}>
            <Row gap={12} style={{ alignItems: 'flex-start' }}>
              <View style={st.preview}><Image source={{ uri: img }} style={StyleSheet.absoluteFill} resizeMode="cover" /></View>
              <View style={{ flex: 1, gap: 6 }}>
                <T v="labelMd" color={colors.secondary}>{from}</T>
                <Field value={title} onChangeText={setTitle} placeholder="Dress name" maxLength={60} />
                {price ? <T v="bodySm" color={colors.onSurfaceVariant}>Listed at {rupee(price)}{site ? ` on ${site}` : ''}</T> : null}
                {analysis ? (
                  <Row gap={6} style={{ flexWrap: 'wrap' }}>
                    <Tag label={analysis.quality === 'good' ? 'Good image' : analysis.quality === 'ok' ? 'Usable image' : 'Poor image'}
                      color={analysis.quality === 'good' ? colors.success : analysis.quality === 'ok' ? colors.secondary : colors.error} bg={colors.surfaceLow} />
                    <Tag label={`${analysis.detail} detail`} />
                    {analysis.width ? <Tag label={`${analysis.width}×${analysis.height}`} /> : null}
                  </Row>
                ) : busy ? <T v="bodySm" color={colors.onSurfaceVariant}>Checking the image…</T> : null}
              </View>
            </Row>
            {analysis?.colours.length ? (
              <Row gap={6} style={{ marginTop: 12 }}>
                <T v="labelMd" color={colors.onSurfaceVariant}>Colours</T>
                {analysis.colours.map((c) => <View key={c.hex} style={[st.swatch, { backgroundColor: c.hex }]} />)}
              </Row>
            ) : null}
            {analysis && (analysis.issues.length || analysis.tips.length) ? (
              <View style={{ marginTop: 10, gap: 4 }}>
                {analysis.issues.map((x) => <Row key={x} gap={6}><Icon name="error_outline" size={16} color={colors.error} /><T v="bodySm">{x}</T></Row>)}
                {analysis.tips.map((x) => <Row key={x} gap={6}><Icon name="lightbulb_outline" size={16} color={colors.onSurfaceVariant} /><T v="bodySm" color={colors.onSurfaceVariant} style={{ flex: 1 }}>{x}</T></Row>)}
              </View>
            ) : null}
            <Pressable onPress={gallery} style={{ marginTop: 10 }}><T v="labelLg" color={colors.secondary}>Use a different image</T></Pressable>
          </View>

          <T v="eyebrow" color={colors.onSurfaceVariant} style={{ marginTop: 20 }}>3 · What kind of dress</T>
          <Row gap={8} style={{ marginTop: 10, flexWrap: 'wrap' }}>
            {CATS.map((c) => <Chip key={c} label={c} active={cat === c} onPress={() => setCat(c)} />)}
          </Row>

          <T v="eyebrow" color={colors.onSurfaceVariant} style={{ marginTop: 20 }}>4 · Try-on type</T>
          <View style={{ gap: 8, marginTop: 10 }}>
            {modes.map((m) => (
              <Pressable key={m.k} onPress={() => setMode(m.k)} style={[st.mode, mode === m.k && st.modeOn]} accessibilityState={{ selected: mode === m.k }}>
                <View style={[st.radio, mode === m.k && st.radioOn]} />
                <View style={{ flex: 1 }}>
                  <Row gap={6}><T v="titleSm">{m.label}</T>{rec === m.k ? <Tag label="Suggested" color={colors.secondary} bg={colors.goldSoft} /> : null}</Row>
                  <T v="bodySm" color={colors.onSurfaceVariant}>{m.sub}</T>
                </View>
                <T v="titleLg">{rupee(prices[m.k].price)}</T>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}

      <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 18 }}>
        Only for your own personal preview. The dress image is never listed or shown to anyone else.
      </T>
    </Screen>
  );
}

const st = StyleSheet.create({
  block: { marginTop: 10, padding: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.surfaceLowest },
  rule: { height: 1, backgroundColor: colors.hairline, marginVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  preview: { width: 96, height: 128, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.surfaceLow },
  swatch: { width: 20, height: 20, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(0,0,0,0.12)' },
  mode: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.surfaceLowest },
  modeOn: { borderColor: colors.primary },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: colors.outlineVariant },
  radioOn: { borderColor: colors.primary, borderWidth: 6 },
});
