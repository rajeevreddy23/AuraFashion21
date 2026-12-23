import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, GENZ, radius, shadow } from '@/theme';
import { BackHeader, Button, Divider, IconBtn, Notice, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { useApp, useProduct } from '@/store/useApp';
import { COMMERCE, rupee } from '@/config/pricing';
import { NO_PRICE, priceText } from '@/data/price';
import { customiseProduct } from '@/studio/fromProduct';
import { useWide } from '@/components/Nav';
import { ProductRails, ServiceStrip } from '@/components/product/Extras';
import { Closer, PairRails, SizeFinder, WearIt } from '@/components/product/Smart';
import { CompareTray } from '@/components/next/CompareTray';
import { Seo } from '@/components/Seo';
import { shareLink, SITE } from '@/smart/share';
import { findSimilarUrl } from '@/smart/lens';
import { toUrl } from '@/services/freeTryOn';
import { useShop } from '@/store/useShop';

const CHART = [
  ['S', '34"', '28"', '42"'],
  ['M', '36"', '30"', '42"'],
  ['L', '38"', '32"', '43"'],
  ['XL', '40"', '34"', '43"'],
  ['XXL', '42"', '36"', '44"'],
];

/** Side-by-side views and close-up sheets are wider than the frame: show all of them instead of cropping. */
const WIDE_SHOT = /^drop-.*-(views|detail\d)$/;

export default function ProductDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const p = useProduct(id);
  const wish = useApp((s) => (p ? s.wishlist.includes(p.id) : false));
  const toggle = useApp((s) => s.toggleWish);
  const add = useApp((s) => s.addToCart);
  const start = useApp((s) => s.startTryOn);
  const prices = useApp((s) => s.prices);
  const [size, setSize] = useState<string | null>(null);
  const [chart, setChart] = useState(false);
  const [vi, setVi] = useState(0);
  const [img, setImg] = useState(0);
  const wide = useWide();
  const [closer, setCloser] = useState<number | null>(null);
  const compare = useShop((s) => s.compare);
  const toggleCompare = useShop((s) => s.toggleCompare);
  const known = p?.id;
  // opening another piece from a rail reuses this screen: start it fresh, and remember what was looked at
  useEffect(() => { setSize(null); setVi(0); setImg(0); if (known) useShop.getState().view(known); }, [known]);

  if (!p) return <Screen header={<BackHeader title="Product Detail" />}><T>Product not found</T></Screen>;
  const variant = p.variants[Math.min(vi, p.variants.length - 1)];
  const shots = [variant.image, ...(p.gallery ?? [])];
  const price = p.price === undefined ? undefined : p.price + variant.extra;
  const mrp = p.mrp && price !== undefined ? p.mrp + variant.extra : undefined;
  const off = mrp && price !== undefined ? Math.round((1 - price / mrp) * 100) : 0;
  // a side-by-side sheet or a close-up confuses a photo search, so those use the main photo
  const shot = shots[Math.min(img, shots.length - 1)];
  const onLens = () => Linking.openURL(findSimilarUrl(toUrl(WIDE_SHOT.test(shot) ? variant.image : shot), `${p.color} ${p.title}`, SITE)).catch(() => toast('Could not open Google Lens'));
  const outOfStock = variant.stock <= 0;

  const tryOn = (mode: 'normal' | 'dual' | 'hd') => {
    if (p.approvalRequired) toast('This boutique likes to approve try-ons of this piece');
    start({ mode, productId: p.id, variantId: variant.id });
    router.push('/tryon/upload');
  };

  return (
    <Screen
      pad={false}
      header={
        <BackHeader
          title={p.boutique}
          sub={p.category}
          right={
            <>
              <IconBtn name={wish ? 'favorite' : 'favorite_border'} accessibilityLabel={wish ? 'Remove from wishlist' : 'Save to wishlist'} color={wish ? colors.maroon : colors.onSurface} onPress={() => { toggle(p.id); toast(wish ? 'Removed from your wishlist' : 'Saved to your wishlist'); }} />
              <IconBtn name="share" accessibilityLabel="Share" onPress={() => shareLink(p.title, `/product/${p.id}`, `${p.title}, ${price === undefined ? '' : `${rupee(price)} `}on Dressmate`)} />
            </>
          }
        />
      }
      footer={
        <View style={{ gap: 10 }}>
        {compare.length ? <CompareTray /> : null}
        <Row gap={10}>
          <Button title={`Try On (${rupee(prices.normal.price)})`} icon="auto_awesome" kind="outline" style={{ flex: 1 }} onPress={() => tryOn('normal')} />
          <Button
            title={price === undefined ? 'Coming soon' : 'Add to Cart'}
            icon="shopping_bag"
            style={{ flex: 1 }}
            disabled={price === undefined}
            onPress={() => {
              if (!size) { toast('Select a size first'); return; }
              if (outOfStock) { toast('This design is out of stock'); return; }
              add({ productId: p.id, variantId: variant.id, size, qty: 1 });
              toast('Added to your bag');
            }}
          />
        </Row>
        </View>
      }
    >
      <Seo title={p.title} description={`${p.title} in ${p.fabric.toLowerCase()}, ${priceText(p)}. Try it on your own photo before you buy.`} path={`/product/${p.id}`} />
      <Closer shots={shots} at={closer} onClose={() => setCloser(null)} />
      <View style={wide ? st.wideRow : null}>
      <View style={wide ? st.galleryWide : null}>
        <Pressable onPress={() => setCloser(Math.min(img, shots.length - 1))} accessibilityRole="imagebutton" accessibilityLabel="Look closer at this photo">
          <Photo src={shots[Math.min(img, shots.length - 1)]} label={`${p.title} — ${variant.name}`} contentFit={WIDE_SHOT.test(shots[Math.min(img, shots.length - 1)]) ? 'contain' : 'cover'} style={{ width: '100%', aspectRatio: 4 / 5 }}>
            <View style={st.aiTag}>
              <Icon name="auto_awesome" size={14} color={colors.primary} />
              <T v="labelMd" color={colors.primary}>AI Try-On Ready</T>
            </View>
            <View style={st.zoom}><Icon name="zoom_in" size={20} color={colors.onSurface} /></View>
            {shots.length > 1 ? (
              <Row gap={6} style={st.dots}>
                {shots.map((_, i) => (
                  <Pressable key={i} onPress={() => setImg(i)} style={[st.dot, img === i && { width: 18, backgroundColor: colors.primary }]} />
                ))}
              </Row>
            ) : null}
          </Photo>
        </Pressable>
        {shots.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingTop: 10 }}>
            {shots.map((src, i) => (
              <Pressable key={src + i} onPress={() => setImg(i)} style={{ borderRadius: radius.base, borderWidth: 2, borderColor: img === i ? colors.primary : 'transparent' }}>
                <Photo src={src} label="" rounded={radius.base - 2} style={{ width: 56, height: 70 }} />
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
      </View>

      <View style={[{ padding: 16, gap: 10 }, wide && { flex: 1, paddingTop: 0, minWidth: 0 }]}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="headlineMd" style={{ flex: 1 }}>{p.title}</T>
          <Row gap={4} style={st.rating}>
            {p.rating && p.reviews ? (
              <>
                <Icon name="star" size={14} color={colors.gold} />
                <T v="labelLg">{p.rating}</T>
                <T v="labelMd" color={colors.onSurfaceVariant}>({p.reviews >= 1000 ? (p.reviews / 1000).toFixed(1) + 'K' : p.reviews})</T>
              </>
            ) : <T v="labelMd">New</T>}
          </Row>
        </Row>
        <Pressable onPress={() => router.push('/(tabs)/shop')}>
          <Row gap={4}>
            <Icon name="storefront" size={16} color={colors.secondary} />
            <T v="labelLg" color={colors.secondary}>{p.boutique}</T>
          </Row>
        </Pressable>
        <Row gap={10}>
          <Num v="headlineLg">{price === undefined ? NO_PRICE : rupee(price)}</Num>
          {mrp ? <Num v="bodyLg" color={colors.outline} style={{ textDecorationLine: 'line-through' }}>{rupee(mrp)}</Num> : null}
          {off ? <Tag label={`${off}% OFF`} color="#fff" bg={colors.maroon} /> : null}
        </Row>
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          {p.tags.map((t) => <Tag key={t} label={t} />)}
        </Row>
        {GENZ ? (
          <Pressable onPress={onLens} style={st.lens} accessibilityRole="link" accessibilityLabel="Find where similar pieces are sold, opens Google Lens in a new tab">
            <Icon name="center_focus_strong" size={24} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <T v="titleSm">See where to find it</T>
              <T v="bodySm" color={colors.onSurfaceVariant}>Search this photo in Google Lens for shops with similar pieces</T>
            </View>
            <Icon name="open_in_new" size={18} color={colors.onSurfaceVariant} />
          </Pressable>
        ) : null}

        <Divider style={{ marginVertical: 6 }} />
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="titleSm">Design: <T v="bodyMd" color={colors.onSurfaceVariant}>{variant.name}</T></T>
          <T v="labelMd" color={colors.onSurfaceVariant}>{p.variants.length === 1 ? 'One design' : `${p.variants.length} designs`}</T>
        </Row>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
          {p.variants.map((v, i) => (
            <Pressable key={v.id} onPress={() => { setVi(i); setImg(0); }} style={[st.variant, vi === i && { borderColor: colors.primary, borderWidth: 2 }]}>
              <Photo src={v.image} label="" rounded={radius.base} style={{ width: 64, height: 80 }}>
                <View style={[st.vDot, { backgroundColor: v.color }]} />
                {v.stock <= 0 ? <View style={st.vSold}><T v="labelSm" color="#fff">Sold out</T></View> : null}
              </Photo>
              <T v="labelSm" numberOfLines={1} style={{ width: 72, marginTop: 4 }}>{v.name.split(' • ')[0]}</T>
              <T v="labelSm" color={v.extra ? colors.secondary : colors.onSurfaceVariant}>{v.extra ? `+${rupee(v.extra)}` : price === undefined ? '' : 'Base price'}</T>
            </Pressable>
          ))}
        </ScrollView>
        {variant.note ? <Tag label={variant.note} icon="auto_awesome" color={colors.secondary} bg={colors.goldSoft} /> : null}
        {variant.stock > 0 && variant.stock <= 2 ? <T v="labelMd" color={colors.maroon}>Only {variant.stock} left in this design</T> : null}

        <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
          <T v="titleSm">Select Size</T>
          <Pressable onPress={() => setChart(!chart)}>
            <Row gap={4}><Icon name="straighten" size={16} color={colors.primary} /><T v="labelLg" color={colors.primary}>Size Guide</T></Row>
          </Pressable>
        </Row>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          {p.sizes.map((sz) => (
            <Pressable key={sz} onPress={() => setSize(sz)} style={[st.size, size === sz && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
              <T v="labelLg" color={size === sz ? '#fff' : colors.onSurface}>{sz}</T>
            </Pressable>
          ))}
        </Row>
        <SizeFinder key={p.id} p={p} onPick={setSize} />
        {chart ? (
          <View style={st.chart}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="titleSm">Indian Ethnic Size Chart (Inches)</T>
              <IconBtn name="close" size={18} onPress={() => setChart(false)} />
            </Row>
            {[['Size', 'Bust', 'Waist', 'Length'], ...CHART].map((r, i) => (
              <Row key={i} style={{ paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderTopColor: colors.ghost }}>
                {r.map((c, j) => <T key={j} v={i ? 'bodyMd' : 'labelMd'} color={i ? colors.onSurface : colors.onSurfaceVariant} style={{ flex: 1 }}>{c}</T>)}
              </Row>
            ))}
          </View>
        ) : null}

        <T v="bodyMd" color={colors.onSurfaceVariant} style={{ marginTop: 6 }}>{p.description}</T>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          <Button title={compare.includes(p.id) ? 'Added to compare' : 'Compare'} icon={compare.includes(p.id) ? 'check' : 'compare_arrows'} kind="outline" small onPress={() => { if (!toggleCompare(p.id)) toast('You can compare three pieces at a time'); }} />
          <Button title="Make a look card" icon="photo_library" kind="outline" small onPress={() => router.push({ pathname: '/lookcard', params: { p: p.id } })} />
          <Button title="Add to my plan" icon="event" kind="outline" small onPress={() => router.push({ pathname: '/planner', params: { p: p.id } })} />
        </Row>
        <WearIt p={p} />
        <ServiceStrip />

        <View style={[st.tryCard, shadow]}>
          <T v="titleSm">Try it on before you buy</T>
          <Row gap={8} style={{ marginTop: 10 }}>
            <Pressable style={st.mode} onPress={() => tryOn('normal')}>
              <Icon name="person" color={colors.primary} />
              <T v="labelLg">Normal</T>
              <T v="titleSm" color={colors.primary}>{rupee(prices.normal.price)}</T>
            </Pressable>
            <Pressable style={st.mode} onPress={() => tryOn('dual')}>
              <Icon name="group" color={colors.primary} />
              <T v="labelLg">Dual (2 people)</T>
              <T v="titleSm" color={colors.primary}>{rupee(prices.dual.price)}</T>
            </Pressable>
            <Pressable style={st.mode} onPress={() => tryOn('hd')}>
              <Icon name="hd" color={colors.secondary} />
              <T v="labelLg">HD Max</T>
              <T v="titleSm" color={colors.secondary}>{rupee(prices.hd.price)}</T>
            </Pressable>
          </Row>
          <T v="labelSm" color={colors.onSurfaceVariant} style={{ marginTop: 8 }}>Try-on uses the "{variant.name}" design. HD Max is best for heavy zari / sequin work.</T>
        </View>

        {p.customizable ? (
          <View style={[st.tryCard, { backgroundColor: colors.goldSoft, borderColor: colors.secondaryContainer }]}>
            <Row gap={8}><Icon name="auto_awesome" color={colors.secondary} /><T v="titleSm" style={{ flex: 1 }}>Make it yours</T></Row>
            <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 4 }}>
              Add small designs (buttis, paisley, peacock, lotus…) on the skirt, blouse or dupatta, see them in 3D, then get stitching quotes from boutiques.
            </T>
            <Row gap={8} style={{ marginTop: 10 }}>
              <Button title="Add Motifs" icon="brush" small kind="dark" style={{ flex: 1 }} onPress={() => { if (customiseProduct(p, variant)) router.push('/studio/motifs'); else toast('Design limit reached — upgrade your plan'); }} />
              <Button title="Get Quotes" icon="gavel" small kind="outline" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/custom/request', params: { productId: p.id, variantId: variant.id } })} />
            </Row>
          </View>
        ) : null}
        <PairRails p={p} />
        <ProductRails p={p} />
        <Notice tone="grey" icon="local_shipping" text={`Free delivery above ${rupee(COMMERCE.freeShippingAbove)} • 7-day return on ready-to-wear (${rupee(COMMERCE.nonDefectReturnFee)} pickup fee if not defective) • prepaid only`} />
      </View>
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  lens: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.surfaceLow },
  wideRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 24, paddingHorizontal: 24, paddingTop: 24 },
  galleryWide: { width: '46%', maxWidth: 560, borderRadius: radius.lg, overflow: 'hidden' },
  aiTag: { position: 'absolute', left: 12, top: 12, flexDirection: 'row', gap: 4, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.92)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.base },
  zoom: { position: 'absolute', right: 12, top: 12, width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' },
  dots: { position: 'absolute', bottom: 12, alignSelf: 'center', left: 0, right: 0, justifyContent: 'center' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.8)' },
  rating: { backgroundColor: colors.goldSoft, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.base },
  variant: { alignItems: 'center', padding: 3, borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent' },
  vDot: { position: 'absolute', right: 4, bottom: 4, width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: '#fff' },
  vSold: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', paddingVertical: 2 },
  size: { minWidth: 52, height: 44, borderRadius: radius.base, borderWidth: 1, borderColor: colors.inputBorder, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, backgroundColor: '#fff' },
  chart: { backgroundColor: '#fff', borderRadius: radius.lg, padding: 12, borderWidth: 1, borderColor: colors.ghost },
  tryCard: { backgroundColor: '#fff', borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.ghost, marginTop: 6 },
  mode: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 12, borderRadius: radius.md, backgroundColor: colors.primarySoft },
});
