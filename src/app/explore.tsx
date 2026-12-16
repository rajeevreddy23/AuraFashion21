/**
 * Explore Dressmate: the full map of the app. A banner carousel up top, then every feature grouped by what you want to do
 * (shop & try, design, pro studio, orders & money, safety), each tile one tap from its screen.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, GENZ, pal, sticker } from '@/theme';
import { BackHeader, Row, Screen } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { FadeInUp } from '@/components/anim';
import { useWide } from '@/components/Nav';
import { FeatureCarousel, FeatureSuite, PremiumSection, Tile, TrustBand, useBanners } from '@/components/home/Premium';

const INK = GENZ ? '#24131F' : colors.onSurface;

const GROUPS: { k: string; t: string; z: string; items: Tile[] }[] = [
  {
    k: 'SHOP & TRY', t: 'Find it, then see it on you', z: 'find it, try it',
    items: [
      { i: 'storefront', t: 'All collections', z: 'shop', s: 'Every boutique, every category', zs: 'all the fits', href: '/(tabs)/shop' },
      { i: 'auto_stories', t: 'The Lookbook', z: 'lookbook', s: 'Stories from the atelier', zs: 'the edits', href: '/lookbook' },
      { i: 'store', t: 'Our ateliers', z: 'boutiques', s: 'Meet the verified makers', zs: 'meet the makers', href: '/ateliers' },
      { i: 'checkroom', t: 'Virtual try-on', z: 'try-on', s: 'Any dress on your photo', zs: 'any fit, your pic', href: '/tryon/share' },
      { i: 'link', t: 'Try from any site', z: 'any link', s: 'Paste a link or screenshot', zs: 'myntra, ajio, insta', href: '/tryon/share' },
      { i: 'favorite_border', t: 'Wishlist', z: 'wishlist', s: 'Pieces you saved', zs: 'saved fits', href: '/(tabs)/profile' },
    ],
  },
  {
    k: 'DESIGN', t: 'Make it entirely yours', z: 'design your own',
    items: [
      { i: 'draw', t: 'Design studio', z: 'design', s: 'Neckline, sleeves, fabric, border', zs: 'build your fit', href: '/(tabs)/design' },
      { i: 'gesture', t: 'Free sketch', z: 'free sketch', s: 'Draw any modern fit', zs: 'draw anything', href: '/studio/sketch?template=custom' },
      { i: 'view_in_ar', t: '3D view', z: '3d view', s: 'Turn your design in 3D', zs: 'spin it', href: '/studio/view' },
      { i: 'brush', t: 'Heritage motifs', z: 'motifs', s: 'Zari, buttas and borders', zs: 'cute motifs', href: '/studio/motifs' },
      { i: 'dashboard', t: 'Moodboard', z: 'moodboard', s: 'Collect ideas in one place', zs: 'pin the vibe', href: '/studio/moodboard' },
      { i: 'auto_awesome', t: 'Ask Dressmate', z: 'ask the AI', s: 'Design ideas from your words', zs: 'spill the vibe', href: '/studio/assistant' },
      { i: 'style', t: 'Personal stylist', z: 'stylist', s: 'Looks matched to you', zs: 'outfit ideas', href: '/studio/stylist' },
    ],
  },
  {
    k: 'PRO STUDIO', t: 'The tools of a fashion house', z: 'designer mode',
    items: [
      { i: 'architecture', t: 'Pattern CAD', z: 'pattern cad', s: 'Real cutting patterns', zs: 'pro patterns', href: '/studio/cad' },
      { i: 'palette', t: 'Colourways', z: 'colourways', s: 'Every shade side by side', zs: 'all the shades', href: '/studio/colorways' },
      { i: 'description', t: 'Tech packs', z: 'tech packs', s: 'Ready for production', zs: 'for the tailor', href: '/studio/techpack' },
      { i: 'photo_camera', t: 'Render studio', z: 'render', s: 'Studio-lit renders', zs: 'pro pics', href: '/studio/render' },
      { i: 'straighten', t: 'Measure in 3D', z: 'measure', s: 'Your exact fit, saved', zs: 'exact size', href: '/studio/measure' },
      { i: 'space_dashboard', t: 'Pro Studio hub', z: 'pro hub', s: 'Everything for serious designers', zs: 'all pro tools', href: '/studio/pro' },
    ],
  },
  {
    k: 'ORDERS & MONEY', t: 'Every order, every rupee, in view', z: 'orders & money',
    items: [
      { i: 'content_cut', t: 'Bespoke stitching', z: 'get it stitched', s: 'Boutiques quote on your design', zs: 'boutiques bid', href: '/custom/request' },
      { i: 'groups', t: 'Family & groups', z: 'squad fits', s: 'One theme for everyone', zs: 'match the crew', href: '/group' },
      { i: 'local_shipping', t: 'Order tracking', z: 'track orders', s: 'Every stage, live', zs: 'where’s my fit', href: '/orders' },
      { i: 'account_balance_wallet', t: 'Wallet', z: 'wallet', s: 'Top up, refunds in seconds', zs: 'instant refunds', href: '/wallet' },
      { i: 'shopping_bag', t: 'Cart', z: 'cart', s: 'Ready when you are', zs: 'your bag', href: '/cart' },
      { i: 'notifications_none', t: 'Notifications', z: 'alerts', s: 'Bids, fittings and deliveries', zs: 'all the pings', href: '/notifications' },
    ],
  },
];

export default function Explore() {
  const wide = useWide();
  const { width } = useWindowDimensions();
  const banners = useBanners();
  const pad = wide ? 32 : 16;
  const h1 = wide ? 60 : Math.round(Math.min(44, Math.max(32, width * 0.095)));
  return (
    <Screen header={<BackHeader title={GENZ ? 'explore' : 'Explore Dressmate'} sub={GENZ ? 'every feature, one place' : 'Every feature in one place'} />} pad={false} bg={GENZ ? '#FFF9F2' : colors.surface} maxW={wide ? 1240 : 640}>
      <View style={{ paddingHorizontal: pad, paddingBottom: 40 }}>
        <FadeInUp style={{ marginTop: 20 }}>
          <Text style={GENZ ? s.zKick : s.cKick}>{GENZ ? 'THE WHOLE APP ✦' : 'THE COMPLETE DRESSMATE'}</Text>
          <Text style={[GENZ ? s.zH1 : s.cH1, { fontSize: h1, lineHeight: h1 * 1.05 }]}>{GENZ ? 'everything you\ncan do here' : 'One atelier,\nevery craft'}</Text>
          <Text style={GENZ ? s.zLead : s.cLead}>{GENZ ? 'shop, try on, design, go pro and get it stitched. all of it lives right here.' : 'Shop, try on, design, perfect the pattern and have it made. Everything Dressmate offers, in one place.'}</Text>
          <Row gap={8} style={{ flexWrap: 'wrap', marginTop: 14 }}>
            {GROUPS.map((g, k) => (
              <View key={g.k} style={GENZ ? [s.zChip, sticker(2), { backgroundColor: [pal.bubble, pal.lilac, pal.sky, pal.mint][k] }] : s.cChip}>
                <Text style={GENZ ? s.zChipT : s.cChipT}>{GENZ ? g.z : g.k}</Text>
              </View>
            ))}
          </Row>
        </FadeInUp>

        <View style={{ marginTop: 22 }}>
          <FeatureCarousel banners={banners} />
        </View>

        {GROUPS.map((g, k) => (
          <PremiumSection key={g.k} kicker={g.k} title={GENZ ? g.z : g.t} delay={k * 40}>
            <FeatureSuite items={g.items} />
          </PremiumSection>
        ))}

        <FadeInUp style={{ marginTop: 40 }}>
          <TrustBand />
        </FadeInUp>

        <FadeInUp style={{ marginTop: 24 }}>
          <Pressable onPress={() => router.push('/(tabs)/home')} style={GENZ ? [s.zHome, sticker(3)] : s.cHome} accessibilityRole="link">
            <Icon name="home" size={18} color={INK} />
            <Text style={GENZ ? s.zHomeT : s.cHomeT}>{GENZ ? 'back to home' : 'Back to home'}</Text>
          </Pressable>
        </FadeInUp>
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  cKick: { fontFamily: fonts.bodySemi, fontSize: 11, letterSpacing: 2, color: colors.gold },
  cH1: { fontFamily: fonts.serif, color: INK, marginTop: 6 },
  cLead: { fontFamily: fonts.body, fontSize: 15, lineHeight: 23, color: colors.onSurfaceVariant, marginTop: 10, maxWidth: 600 },
  cChip: { borderWidth: 1, borderColor: colors.outlineVariant, paddingHorizontal: 12, paddingVertical: 7 },
  cChipT: { fontFamily: fonts.bodySemi, fontSize: 10.5, letterSpacing: 1.4, color: INK },
  cHome: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'center', borderWidth: 1, borderColor: INK, paddingHorizontal: 18, height: 44 },
  cHomeT: { fontFamily: fonts.bodySemi, fontSize: 13, color: INK },
  zKick: { fontFamily: fonts.headExtra, fontSize: 12, letterSpacing: 1.2, color: '#C2257A' },
  zH1: { fontFamily: fonts.display, color: INK, letterSpacing: -1.4, marginTop: 4 },
  zLead: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 22, color: '#5E4B66', marginTop: 8, maxWidth: 600 },
  zChip: { borderWidth: 2, borderColor: INK, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  zChipT: { fontFamily: fonts.headExtra, fontSize: 13, color: INK },
  zHome: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'center', borderWidth: 2, borderColor: INK, borderRadius: 999, paddingHorizontal: 18, height: 44, backgroundColor: pal.sun },
  zHomeT: { fontFamily: fonts.headExtra, fontSize: 14, color: INK },
});
