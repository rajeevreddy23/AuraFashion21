import { useNotices } from '@/services/notices';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, radius, shadow } from '@/theme';
import { rupee } from '@/config/pricing';
import { priceText } from '@/data/price';
import { Product } from '@/data/mock';
import { useApp } from '@/store/useApp';
import { Icon } from './Icon';
import { Monogram } from './Monogram';
import { ThemeSwitch, useWide } from './Nav';
import { Photo } from './Photo';
import { IMAGES } from '@/data/images';
import { productArt } from '@/data/productArt';
import { GarmentArt } from '@/sketch/DesignTile';
import { Button, IconBtn, Num, Row, T, Tag } from './ui';
import { deliveryBy, discountOf } from '@/data/shopFilter';

const DELIVERY = deliveryBy();

/** "Home" style top app bar: logo · title · search · bell · bag · account (on wide screens) */
export function TopBar({ title, onSearch }: { title: string; onSearch?: () => void }) {
  const cart = useApp((s) => s.cart.reduce((n, c) => n + c.qty, 0));
  const name = useApp((s) => s.user?.name.trim());
  const wide = useWide();
  const { unread } = useNotices();
  return (
    <View style={st.top}>
      <Monogram size={36} />
      <T v="headlineSmSerif" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ flex: 1, marginLeft: 10, fontSize: 28, lineHeight: 32 }}>{title}</T>
      <ThemeSwitch compact />
      <IconBtn name="search" onPress={onSearch ?? (() => router.push('/search'))} />
      <IconBtn name="notifications_none" onPress={() => router.push('/notifications')} badge={unread || undefined} />
      <IconBtn name="shopping_bag" onPress={() => router.push('/cart')} badge={cart || undefined} />
      {wide ? (
        <Pressable onPress={() => router.push('/(tabs)/profile')} accessibilityRole="link" accessibilityLabel="Your account" style={st.me}>
          {name ? <T v="labelLg" color={colors.primary}>{name[0].toUpperCase()}</T> : <Icon name="person" size={20} color={colors.primary} />}
        </Pressable>
      ) : null}
    </View>
  );
}

export function SearchBar({ value, onChangeText, placeholder = 'Search the shop', onCamera, editable = true, onPress }: { value?: string; onChangeText?: (t: string) => void; placeholder?: string; onCamera?: () => void; editable?: boolean; onPress?: () => void }) {
  const { TextInput } = require('react-native');
  return (
    <Pressable onPress={onPress} style={st.search}>
      <Icon name="search" size={22} color={colors.onSurfaceVariant} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.onSurfaceVariant}
        editable={editable}
        pointerEvents={editable ? 'auto' : 'none'}
        style={[{ flex: 1, fontSize: 15, color: colors.onSurface, fontFamily: 'DMSans_400Regular' }, { outlineStyle: 'none' } as object]}
      />
      <IconBtn name="photo_camera" size={20} bg={colors.surfaceContainer} onPress={onCamera ?? (() => router.push('/tryon/share'))} />
    </Pressable>
  );
}

/** Dress drawn on a model — shown until a real product photo is added. */
export function ProductArt({ p }: { p: Product }) {
  const a = React.useMemo(() => productArt(p), [p]);
  return <GarmentArt template={a.template} spec={a.spec} uid={`pa-${p.id}`} background="transparent" />;
}

export function ProductCard({ p, width, compact }: { p: Product; width?: number; compact?: boolean }) {
  const wish = useApp((s) => s.wishlist.includes(p.id));
  const toggle = useApp((s) => s.toggleWish);
  const price = useApp((s) => s.prices.normal.price);
  const off = discountOf(p);
  const best = !compact && p.reviews >= 300 && p.rating >= 4.6;
  const stock = p.variants?.length ? p.variants.reduce((a, v) => a + (v.stock ?? 5), 0) : 0;
  // with a mouse, resting on a card shows its second photo
  const [over, setOver] = React.useState(false);
  const second = p.gallery?.find((g) => /-back$|-pallu$|-view-back$/.test(g));
  const few = !compact && stock > 0 && stock <= 3 ? stock : 0;
  return (
    <Pressable onPress={() => router.push(`/product/${p.id}`)} onHoverIn={() => setOver(true)} onHoverOut={() => setOver(false)} style={[st.card, width ? { width } : { flex: 1 }]}>
      <Photo src={over && second ? second : p.image} label={p.title} style={{ aspectRatio: 3 / 4, width: '100%' }} art={!IMAGES[p.image] && !/^(https?:|file:|data:)/.test(p.image) ? <ProductArt p={p} /> : undefined}>
        <IconBtn name={wish ? 'favorite' : 'favorite_border'} color={wish ? colors.maroon : colors.onSurface} bg="rgba(255,255,255,0.85)" size={18} accessibilityLabel={wish ? `Remove ${p.title} from wishlist` : `Save ${p.title} to wishlist`} onPress={() => toggle(p.id)} style={st.heart} />
        {off ? <Tag label={`${off}% OFF`} color="#fff" bg={colors.maroon} style={{ position: 'absolute', left: 8, top: 8 }} /> : null}
        {best ? <Tag label="Bestseller" color="#fff" bg="#1F1F1F" style={{ position: 'absolute', left: 8, top: off ? 34 : 8 }} /> : null}
        {few ? <View style={st.few}><T v="labelSm" color="#fff" style={{ fontFamily: fonts.bodySemi, fontSize: 11 }}>Only {few} left</T></View> : null}
      </Photo>
      <View style={{ padding: 10, gap: 2 }}>
        {!compact ? <T v="labelSm" color={colors.onSurface} numberOfLines={1} style={{ fontFamily: fonts.bodySemi }}>{p.boutique}</T> : null}
        <T v="titleSm" numberOfLines={1}>{p.title}</T>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={6}>
            <Num v="titleLg" style={{ fontSize: p.price === undefined ? 13 : 17 }}>{priceText(p)}</Num>
            {p.mrp && !compact ? <Num v="bodySm" color={colors.outline} style={{ textDecorationLine: 'line-through' }}>{rupee(p.mrp)}</Num> : null}
          </Row>
          {compact ? <T v="labelSm" color={colors.onSurfaceVariant}>AI Ready</T> : null}
        </Row>
        {!compact ? (
          <Row gap={4} style={{ marginTop: 2 }}>
            {p.rating && p.reviews ? (
              <>
                <View style={st.rate}><T v="labelSm" color="#fff" style={{ fontFamily: fonts.bodySemi }}>{p.rating.toFixed(1)}</T><Icon name="star" size={10} color="#fff" /></View>
                <T v="labelSm" color={colors.outline}>({p.reviews >= 1000 ? `${(p.reviews / 1000).toFixed(1)}k` : p.reviews})</T>
              </>
            ) : null}
            {off ? <T v="labelSm" color={colors.maroon} style={{ fontFamily: fonts.bodySemi, marginLeft: 'auto' }}>{off}% off</T> : null}
          </Row>
        ) : null}
        {!compact ? (
          <Row gap={4} style={{ marginTop: 2 }}>
            <Icon name="verified" size={12} color="#2874F0" />
            <T v="labelSm" color={colors.onSurfaceVariant} numberOfLines={1}>Verified boutique</T>
          </Row>
        ) : null}
        {!compact && p.price !== undefined ? <T v="labelSm" color={colors.onSurfaceVariant} numberOfLines={1}>Free delivery by <T v="labelSm" color={colors.onSurface} style={{ fontFamily: fonts.bodySemi }}>{DELIVERY}</T></T> : null}
        {!compact ? (
          <Button
            title={`Try On (${rupee(price)})`}
            icon="checkroom"
            kind="outline"
            small
            style={{ marginTop: 8 }}
            onPress={() => {
              useApp.getState().startTryOn({ mode: 'normal', productId: p.id });
              router.push('/tryon/upload');
            }}
          />
        ) : null}
      </View>
    </Pressable>
  );
}

export const st = StyleSheet.create({
  me: { width: 38, height: 38, borderRadius: 19, marginLeft: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, backgroundColor: colors.surface },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surfaceLowest, borderRadius: radius.base, paddingLeft: 18, paddingRight: 8, height: 60, ...shadow, borderWidth: 1, borderColor: colors.ghost },
  card: { backgroundColor: colors.surfaceLowest, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, overflow: 'hidden' },
  rate: { flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: '#1E7B4F', borderRadius: 3, paddingHorizontal: 5, paddingVertical: 1 },
  heart: { position: 'absolute', right: 8, top: 8, width: 34, height: 34 },
  few: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingVertical: 4, alignItems: 'center', backgroundColor: 'rgba(140,29,44,0.88)' },
});
