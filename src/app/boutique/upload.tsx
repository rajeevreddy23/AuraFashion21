import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Chip, Field, IconBtn, Notice, Radio, Row, Screen, T, Tag, toast } from '@/components/ui';
import { cleanText, sanitizeImage } from '@/services/security';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { useApp } from '@/store/useApp';
import { Category } from '@/data/mock';
import { COMMERCE, rupee } from '@/config/pricing';
import { catalog } from '@/services/api';

const CATS: Category[] = ['Lehenga', 'Sarees', 'Sharara', 'Anarkali', 'Kurtis', 'Gowns', 'Blouses', 'Indo-western', 'Menswear'];
const FABRICS = ['Silk', 'Brocade', 'Velvet', 'Chiffon', 'Organza', 'Georgette', 'Cotton'];
const SIZES = ['S', 'M', 'L', 'XL', 'XXL', 'Custom'];
type Vis = 'public' | 'approval' | 'private';
interface VDraft { key: string; name: string; color: string; image?: string; extra: string; stock: string }
const SWATCH = ['#9E1B32', '#0B5D3F', '#C98C8F', '#0F5E6B', '#B08A3E', '#6E1E2E', '#F3EEE2', '#1F2F5C'];

export default function BoutiqueUpload() {
  const add = useApp((s) => s.addProduct);
  const me = useApp((s) => s.user?.name) || 'My boutique';
  const [photos, setPhotos] = useState<(string | undefined)[]>([undefined, undefined, undefined]);
  const [title, setTitle] = useState('');
  const [cat, setCat] = useState<Category>('Lehenga');
  const [price, setPrice] = useState('');
  const [fabric, setFabric] = useState('Silk');
  const [sizes, setSizes] = useState<string[]>(['S', 'M', 'L']);
  const [vis, setVis] = useState<Vis>('public');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [variants, setVariants] = useState<VDraft[]>([{ key: 'v0', name: 'Base design', color: SWATCH[0], extra: '0', stock: '5' }]);
  const p = Number(price || 0);
  const patchV = (k: string, patch: Partial<VDraft>) => setVariants((vs) => vs.map((v) => (v.key === k ? { ...v, ...patch } : v)));
  const pickV = async (k: string) => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (r.canceled) return;
    try { patchV(k, { image: await sanitizeImage(r.assets[0].uri, r.assets[0]) }); } catch (e) { toast((e as Error).message); }
  };
  const net = Math.round(p * (1 - COMMERCE.readyToWearCommissionPct / 100));

  const pick = async (i: number) => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (r.canceled) return;
    try {
      const clean = await sanitizeImage(r.assets[0].uri, r.assets[0]);
      setPhotos((ph) => ph.map((x, j) => (j === i ? clean : x)));
    } catch (e) { toast((e as Error).message); }
  };

  const publish = async () => {
    if (!photos[0]) return toast('Add at least the front photo');
    const t = cleanText(title, 80);
    if (t.length < 4 || p < COMMERCE.minOrder) return toast(`Add a title and a price of at least ${rupee(COMMERCE.minOrder)}`);
    if (p > 500000) return toast('Price looks wrong — max ₹5,00,000');
    if (!sizes.length) return toast('Select at least one size');
    for (const v of variants) {
      if (cleanText(v.name, 40).length < 2) return toast('Give every design a name');
      if (+v.extra < 0 || +v.extra > COMMERCE.maxVariantExtra) return toast(`Extra price must be ₹0–${rupee(COMMERCE.maxVariantExtra)}`);
      if (variants.length > 1 && !v.image) return toast(`Add a photo for "${v.name}" — try-on needs it`);
    }
    setBusy(true);
    const created = await catalog.create({
      title: t, boutique: me, boutiqueId: `own-${me.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, price: p, category: cat, fabric, color: variants[0].name, tags: [fabric, cat], rating: 0, reviews: 0,
      image: photos[0]!, sizes, tryOnReady: vis !== 'private', approvalRequired: vis === 'approval', description: `${fabric} ${cat.toLowerCase()} by ${me}.`,
      customizable: true,
      variants: variants.map((v, i) => ({ id: `new-${Date.now()}-${i}`, name: cleanText(v.name, 40), color: v.color, image: v.image ?? photos[0]!, extra: +v.extra || 0, stock: Math.max(0, +v.stock || 0) })),
    });
    if (vis !== 'private') add(created);
    setBusy(false);
    setDone(true);
  };

  return (
    <Screen
      header={<BackHeader title="Boutique Upload" right={<Tag label="Draft" color={colors.secondary} bg={colors.goldSoft} />} />}
      footer={<Button title="Publish to Catalog" icon="publish" loading={busy} onPress={publish} />}
    >
      <Row gap={10} style={{ marginTop: 12 }}>
        <Icon name="storefront" color={colors.primary} />
        <View><T v="titleSm">{me}</T><T v="bodySm" color={colors.onSurfaceVariant}>Add a new piece to your AI Try-On catalog</T></View>
      </Row>

      {done ? (
        <View style={st.done}>
          <Icon name="check_circle" size={22} color={colors.primary} />
          <T v="titleSm" style={{ flex: 1 }}>Design added to your catalogue</T>
          <Button title="Dismiss" small kind="ghost" onPress={() => router.back()} />
        </View>
      ) : null}

      <Row style={{ justifyContent: 'space-between', marginTop: 18 }}>
        <T v="titleSm">Garment Photos</T>
        <T v="labelMd" color={colors.onSurfaceVariant}>3 angles recommended</T>
      </Row>
      <Row gap={10} style={{ marginTop: 10 }}>
        {['Front', 'Back', 'Detail'].map((l, i) => (
          <Pressable key={l} onPress={() => pick(i)} style={{ flex: 1 }}>
            {photos[i] ? (
              <Photo src={photos[i]} label="" rounded={radius.md} style={{ aspectRatio: 3 / 4 }}>
                <Tag label={l} icon="check_circle" color="#fff" bg={colors.primary} style={{ position: 'absolute', left: 6, bottom: 6 }} />
              </Photo>
            ) : (
              <View style={st.slot}>
                <Icon name={i === 2 ? 'zoom_in' : 'add_a_photo'} size={26} color={colors.primary} />
                <T v="labelMd">{l}</T>
                <T v="labelSm" color={colors.onSurfaceVariant}>{i === 2 ? 'Embroidery' : 'Tap to upload'}</T>
              </View>
            )}
          </Pressable>
        ))}
      </Row>
      <Notice style={{ marginTop: 12 }} tone="gold" icon="auto_awesome" text="Clear, well-lit photos on a plain background give much better AI try-on results." />

      <T v="headlineSm" style={{ marginTop: 20, marginBottom: 10 }}>Design Details</T>
      <Field label="Dress Title" placeholder="e.g. Royal Zari Bridal Lehenga" value={title} onChangeText={setTitle} />
      <T v="labelMd" color={colors.onSurfaceVariant} style={{ marginTop: 14, marginBottom: 6 }}>Category</T>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>{CATS.map((c) => <Chip key={c} label={c} active={cat === c} onPress={() => setCat(c)} />)}</Row>
      <Field style={{ marginTop: 14 }} label="Price (₹)" icon="currency_rupee" keyboardType="number-pad" value={price} onChangeText={(t) => setPrice(t.replace(/\D/g, ''))} />
      {p > 0 ? <T v="bodySm" color={colors.primary} style={{ marginTop: 6 }}>You receive {rupee(net)} per sale after the {COMMERCE.readyToWearCommissionPct}% platform fee.</T> : null}
      <T v="labelMd" color={colors.onSurfaceVariant} style={{ marginTop: 14, marginBottom: 6 }}>Fabric Type</T>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>{FABRICS.map((f) => <Chip key={f} label={f} active={fabric === f} onPress={() => setFabric(f)} />)}</Row>
      <T v="labelMd" color={colors.onSurfaceVariant} style={{ marginTop: 14, marginBottom: 6 }}>Available Sizes (tap to toggle)</T>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {SIZES.map((s) => <Chip key={s} label={s} active={sizes.includes(s)} onPress={() => setSizes((x) => (x.includes(s) ? x.filter((y) => y !== s) : [...x, s]))} />)}
      </Row>

      <Row style={{ justifyContent: 'space-between', marginTop: 20, marginBottom: 4 }}>
        <T v="headlineSm">Design Variants</T>
        <T v="labelMd" color={colors.onSurfaceVariant}>{variants.length}/{COMMERCE.maxVariantsPerDress}</T>
      </Row>
      <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginBottom: 10 }}>
        Same dress in different colours or work (zari / mirror / pearl). Each design gets its own photo so shoppers can try on exactly that one.
      </T>
      <View style={{ gap: 10 }}>
        {variants.map((v, i) => (
          <View key={v.key} style={st.vCard}>
            <Row gap={10} style={{ alignItems: 'flex-start' }}>
              <Pressable onPress={() => pickV(v.key)}>
                {v.image ? <Photo src={v.image} label="" rounded={radius.base} style={{ width: 64, height: 84 }} /> : (
                  <View style={[st.slot, { width: 64, aspectRatio: undefined, height: 84 }]}><Icon name="add_a_photo" size={20} color={colors.primary} /><T v="labelSm">Photo</T></View>
                )}
              </Pressable>
              <View style={{ flex: 1, gap: 8 }}>
                <Field placeholder={`Design ${i + 1} name, e.g. Wine • Mirror`} value={v.name} onChangeText={(t) => patchV(v.key, { name: t })} />
                <Row gap={8}>
                  <Field style={{ flex: 1 }} label="Extra ₹" keyboardType="number-pad" value={v.extra} onChangeText={(t) => patchV(v.key, { extra: t.replace(/\D/g, '') })} />
                  <Field style={{ flex: 1 }} label="Stock" keyboardType="number-pad" value={v.stock} onChangeText={(t) => patchV(v.key, { stock: t.replace(/\D/g, '').slice(0, 4) })} />
                </Row>
                <Row gap={6} style={{ flexWrap: 'wrap' }}>
                  {SWATCH.map((c) => (
                    <Pressable key={c} onPress={() => patchV(v.key, { color: c })} style={[st.sw, { backgroundColor: c }, v.color === c && { borderColor: colors.primary, borderWidth: 3 }]} />
                  ))}
                </Row>
              </View>
              {variants.length > 1 ? <IconBtn name="delete_outline" size={20} color={colors.maroon} onPress={() => setVariants((vs) => vs.filter((x) => x.key !== v.key))} /> : null}
            </Row>
          </View>
        ))}
      </View>
      {variants.length < COMMERCE.maxVariantsPerDress ? (
        <Button title="Add another design" icon="add" kind="outline" small style={{ marginTop: 10 }} onPress={() => setVariants((vs) => [...vs, { key: 'v' + Date.now(), name: '', color: SWATCH[vs.length % SWATCH.length], extra: '0', stock: '5' }])} />
      ) : null}

      <T v="headlineSm" style={{ marginTop: 20, marginBottom: 10 }}>Catalog Visibility</T>
      <View style={{ gap: 10 }}>
        {([
          ['public', 'public', 'Public Catalog', 'Visible to all shoppers for instant AI Try-On'],
          ['approval', 'verified_user', 'Approval Required', 'Shoppers request permission before trying on'],
          ['private', 'lock', 'Private', 'Only visible to your boutique team'],
        ] as const).map(([k, i, t, s]) => (
          <Pressable key={k} onPress={() => setVis(k)} style={[st.vis, vis === k && { borderColor: colors.primary, borderWidth: 1.5 }]}>
            <Icon name={i} color={colors.primary} />
            <View style={{ flex: 1 }}><T v="titleSm">{t}</T><T v="bodySm" color={colors.onSurfaceVariant}>{s}</T></View>
            <Radio on={vis === k} />
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  slot: { aspectRatio: 3 / 4, borderRadius: radius.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.primaryFixed, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: '#fff' },
  vis: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.ghost },
  vCard: { backgroundColor: '#fff', borderRadius: radius.lg, padding: 12, borderWidth: 1, borderColor: colors.ghost },
  sw: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: '#fff' },
  done: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.primarySoft, borderRadius: radius.lg, padding: 12, marginTop: 12 },
});
