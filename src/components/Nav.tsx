/**
 * Site navigation.
 *  - Laptop / desktop web (width ≥ 900): a top navbar on every page + a full website footer.
 *  - Phone: solid bottom tabs (shopper tabs in (tabs)/_layout, boutique tabs here) and a Home button in inner-page headers.
 */
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, EDGE, BW, fonts, GENZ, MODE, sticker } from '@/theme';
import { switchMode } from '@/theme/switch';
import { Icon } from './Icon';
import { useApp } from '@/store/useApp';

export const WIDE = 900;
export const useWide = () => useWindowDimensions().width >= WIDE;

export type NavArea = 'shopper' | 'boutique' | 'none';
/** Which navigation a route belongs to. Login, the start redirect and admin have none. */
export function areaFor(path: string): NavArea {
  // '/' is the shopper Home tab (the start redirect sends logged-out people to /login straight away)
  if (path.startsWith('/login') || path.startsWith('/admin')) return 'none';
  if (path.startsWith('/boutique')) return 'boutique';
  return 'shopper';
}
/** Where the Home button goes for this area. */
export const homeFor = (path: string) => (areaFor(path) === 'boutique' ? '/boutique' : '/(tabs)/home');

type Link = { label: string; href: string; icon: string; match: (p: string) => boolean };
const SHOP_LINKS: Link[] = [
  { label: 'Home', href: '/(tabs)/home', icon: 'home', match: (p) => p === '/' || p === '/home' },
  { label: 'Shop', href: '/(tabs)/shop', icon: 'storefront', match: (p) => p.startsWith('/shop') || p.startsWith('/product') },
  { label: 'Design', href: '/(tabs)/design', icon: 'draw', match: (p) => p.startsWith('/design') || p.startsWith('/studio') },
  { label: 'Try-on', href: '/tryon/share', icon: 'auto_awesome', match: (p) => p.startsWith('/tryon') },
  { label: 'Social', href: '/(tabs)/community', icon: 'people_outline', match: (p) => p.startsWith('/community') },
  { label: 'Orders', href: '/orders', icon: 'local_shipping', match: (p) => p.startsWith('/orders') || p.startsWith('/custom') },
];
export const BOUTIQUE_LINKS: Link[] = [
  { label: 'Dashboard', href: '/boutique', icon: 'space_dashboard', match: (p) => p === '/boutique' },
  { label: 'Orders', href: '/boutique/orders', icon: 'content_cut', match: (p) => p.startsWith('/boutique/orders') || p.startsWith('/boutique/production') },
  { label: 'Leads', href: '/boutique/leads', icon: 'gavel', match: (p) => p.startsWith('/boutique/leads') || p.startsWith('/boutique/quote') },
  { label: 'Upload', href: '/boutique/upload', icon: 'add_photo_alternate', match: (p) => p.startsWith('/boutique/upload') },
  { label: 'Payouts', href: '/boutique/payouts', icon: 'account_balance_wallet', match: (p) => p.startsWith('/boutique/payouts') },
];

const go = (href: string) => router.navigate(href as never);

/* ------------------------------------------------------------------ top navbar (laptop) */
export function TopNav({ area }: { area: Exclude<NavArea, 'none'> }) {
  const path = usePathname();
  const cart = useApp((s) => s.cart.reduce((n, c) => n + c.qty, 0));
  const wish = useApp((s) => s.wishlist.length);
  const switchView = useApp((s) => s.switchView);
  const roles = useApp((s) => s.roles ?? []);
  const links = area === 'boutique' ? BOUTIQUE_LINKS : SHOP_LINKS;
  return (
    <View style={st.top}>
      <View style={st.topIn}>
        <Pressable onPress={() => go(area === 'boutique' ? '/boutique' : '/(tabs)/home')} style={st.brandRow} accessibilityLabel="Dressmate home">
          <View style={st.mono}><Text style={st.monoT}>D</Text></View>
          <View>
            <Text style={st.brand}>dressmate</Text>
            {area === 'boutique' ? <Text style={st.brandTag}>for boutiques</Text> : null}
          </View>
        </Pressable>
        <View style={st.links}>
          {links.map((l) => {
            const on = l.match(path);
            return (
              <Pressable key={l.label} onPress={() => go(l.href)} style={[st.link, on && st.linkOn]} accessibilityRole="link" accessibilityState={{ selected: on }}>
                <Icon name={l.icon} size={17} color={on ? '#fff' : colors.onSurface} />
                <Text style={[st.linkT, on && { color: '#fff' }]}>{l.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={st.right}>
          {area === 'shopper' ? (
            <>
              <Pressable onPress={() => router.push('/search')} style={st.round} accessibilityRole="search" accessibilityLabel="Search"><Icon name="search" size={20} /></Pressable>
              <Pressable onPress={() => router.push('/wishlist')} style={st.round} accessibilityLabel="Wishlist">
                <Icon name="favorite_border" size={20} />
                {wish ? <View style={st.badge}><Text style={st.badgeT}>{wish}</Text></View> : null}
              </Pressable>
              <Pressable onPress={() => go('/notifications')} style={st.round} accessibilityLabel="Notifications"><Icon name="notifications_none" size={20} /></Pressable>
              <Pressable onPress={() => go('/cart')} style={st.round} accessibilityLabel="Cart">
                <Icon name="shopping_bag" size={20} />
                {cart ? <View style={st.badge}><Text style={st.badgeT}>{cart}</Text></View> : null}
              </Pressable>
              {roles.includes('boutique') ? (
                <Pressable onPress={() => { switchView('boutique'); go('/boutique'); }} style={st.switch}><Text style={st.switchT}>My boutique</Text></Pressable>
              ) : null}
              <Pressable onPress={() => go('/(tabs)/profile')} style={[st.round, st.avatar]} accessibilityLabel="Account"><Icon name="person" size={20} color="#fff" /></Pressable>
            </>
          ) : (
            <>
              <Pressable onPress={() => go('/boutique/models')} style={st.round} accessibilityLabel="Model library"><Icon name="person_pin" size={20} /></Pressable>
              <Pressable onPress={() => { switchView('shopper'); go('/(tabs)/home'); }} style={st.switch}><Text style={st.switchT}>Shop as customer</Text></Pressable>
            </>
          )}
        </View>
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ theme switch */
/** One tap swaps the whole app between the Gen-Z look and the Classic look. */
export function ThemeSwitch({ style, compact }: { style?: object; compact?: boolean }) {
  return (
    <Pressable
      onPress={() => switchMode(GENZ ? 'classic' : 'genz')}
      accessibilityRole="button"
      accessibilityLabel={GENZ ? 'Switch to the classic theme' : 'Switch to the Gen-Z theme'}
      style={[{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: compact ? 0 : 12, width: compact ? 40 : undefined, justifyContent: 'center', borderRadius: 20, backgroundColor: GENZ ? colors.goldLight : colors.primarySoft, borderWidth: BW, borderColor: GENZ ? EDGE : colors.primaryFixed }, GENZ ? sticker(2) : null, style]}
    >
      <Icon name={GENZ ? 'auto_awesome' : 'diamond'} size={17} color={GENZ ? colors.onSurface : colors.primary} />
      {compact ? null : <Text style={{ fontSize: 12.5, fontFamily: fonts.bodyBold, color: GENZ ? colors.onSurface : colors.primary }}>{GENZ ? 'gen-z' : 'classic'}</Text>}
    </Pressable>
  );
}
export { MODE };

/* ------------------------------------------------------------------ boutique bottom tabs (phone) */
export function BoutiqueTabs() {
  const path = usePathname();
  const insets = useSafeAreaInsets();
  return (
    <View style={[st.btabs, { paddingBottom: Math.max(insets.bottom, 6) }]}>
      {BOUTIQUE_LINKS.map((l) => {
        const on = l.match(path);
        return (
          <Pressable key={l.label} onPress={() => go(l.href)} style={st.btab} accessibilityRole="button" accessibilityLabel={l.label} accessibilityState={{ selected: on }}>
            <View style={[st.btabIcon, on && st.btabIconOn]}><Icon name={l.icon} size={20} color={on ? '#fff' : colors.onSurfaceVariant} /></View>
            <Text style={[st.btabT, on && { color: colors.primary, fontFamily: fonts.bodyBold }]}>{l.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ------------------------------------------------------------------ website footer (laptop) */
export function SiteFooter({ area }: { area: Exclude<NavArea, 'none'> }) {
  const cols = area === 'boutique'
    ? [
        { h: 'Run your boutique', l: [['Dashboard', '/boutique'], ['Custom orders', '/boutique/orders'], ['Production board', '/boutique/production'], ['Model library', '/boutique/models']] },
        { h: 'Grow', l: [['Stitching leads', '/boutique/leads'], ['Upload a design', '/boutique/upload'], ['Tech packs', '/boutique/techpack']] },
        { h: 'Money', l: [['Payouts', '/boutique/payouts'], ['Escrow & fees', '/boutique/payouts']] },
      ]
    : [
        { h: 'Shop', l: [['All dresses', '/(tabs)/shop'], ['Try any dress', '/tryon/share'], ['Search', '/search'], ['Wishlist', '/wishlist'], ['Compare', '/compare'], ['Cart', '/cart']] },
        { h: 'Create', l: [['Design studio', '/(tabs)/design'], ['Free sketch', '/studio/sketch?template=custom'], ['Look cards', '/lookcard'], ['Get it stitched', '/custom/request']] },
        { h: 'Discover', l: [['Stories', '/stories'], ['Find your style', '/match'], [GENZ ? 'Outfit planner' : 'Wedding planner', '/planner'], ['The Lookbook', '/lookbook'], ['Our ateliers', '/ateliers'], ['Explore Dressmate', '/explore'], ['Security centre', '/security']] },
        { h: 'You', l: [['Orders', '/orders'], ['Wallet', '/wallet'], ['Account', '/(tabs)/profile'], ['Notifications', '/notifications']] },
      ];
  return (
    <View style={st.foot}>
      <View style={st.footIn}>
        <View style={{ flex: 1.3, minWidth: 220 }}>
          <Text style={st.footBrand}>dressmate</Text>
          <Text style={st.footTag}>{area === 'boutique' ? 'Your boutique, online. Bids, orders and escrow payouts in one place.' : 'your fashion mate ✦ try it, design it, get it stitched.'}</Text>
          <View style={st.trust}>
            <Icon name="verified_user" size={16} color={colors.goldLight} />
            <Text style={st.trustT}>{area === 'boutique' ? 'Escrow-protected payouts' : 'Safe escrow payments for custom stitching'}</Text>
          </View>
        </View>
        {cols.map((c) => (
          <View key={c.h} style={{ flex: 1, minWidth: 140 }}>
            <Text style={st.footH}>{c.h}</Text>
            {c.l.map(([label, href]) => (
              <Pressable key={label} onPress={() => go(href)} accessibilityRole="link"><Text style={st.footL}>{label}</Text></Pressable>
            ))}
          </View>
        ))}
      </View>
      <View style={st.footBar}>
        <Text style={st.footSmall}>© {new Date().getFullYear()} Dressmate · Made in India</Text>
        <Text style={st.footSmall}>Privacy · Terms · Help</Text>
      </View>
    </View>
  );
}

const shadowTop = Platform.OS === 'web' ? ({ boxShadow: '0 4px 18px rgba(0,0,0,0.06)' } as object) : {};
const st = StyleSheet.create({
  top: { backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: colors.hairline, zIndex: 10, ...shadowTop },
  topIn: { width: '100%', maxWidth: 1240, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, height: 68, gap: 16 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mono: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-6deg' }] },
  monoT: { fontFamily: fonts.display, fontSize: 20, color: GENZ ? colors.goldLight : '#FFD84D' },
  brand: { fontFamily: fonts.display, fontSize: 24, letterSpacing: -1, color: colors.onSurface, lineHeight: 26 },
  brandTag: { fontFamily: fonts.bodySemi, fontSize: 10, color: colors.maroon, letterSpacing: 0.5 },
  links: { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 4 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999 },
  linkOn: { backgroundColor: colors.primary },
  linkT: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.onSurface },
  right: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceLow },
  avatar: { backgroundColor: colors.maroon },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: colors.maroon, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3, borderWidth: 1.5, borderColor: '#fff' },
  badgeT: { color: '#fff', fontSize: 9.5, fontFamily: fonts.bodyBold },
  switch: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1.5, borderColor: colors.onSurface },
  switchT: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.onSurface },
  btabs: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderTopWidth: BW, borderTopColor: GENZ ? EDGE : colors.hairline, paddingTop: 6 },
  btab: { flex: 1, alignItems: 'center', gap: 3 },
  btabIcon: { width: 48, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  btabIconOn: { backgroundColor: colors.primary },
  btabT: { fontSize: 10.5, fontFamily: fonts.bodyMedium, color: colors.onSurfaceVariant },
  foot: { backgroundColor: colors.night, marginTop: 40 },
  footIn: { width: '100%', maxWidth: 1240, alignSelf: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 32, paddingHorizontal: 24, paddingTop: 44, paddingBottom: 28 },
  footBrand: { fontFamily: fonts.display, fontSize: 34, letterSpacing: -1.5, color: GENZ ? colors.goldLight : '#FFD84D' },
  footTag: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, color: 'rgba(255,255,255,0.75)', marginTop: 6, maxWidth: 300 },
  trust: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16 },
  trustT: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.goldLight },
  footH: { fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase', color: '#FFB3D1', marginBottom: 12 },
  footL: { fontFamily: fonts.body, fontSize: 14, color: 'rgba(255,255,255,0.85)', paddingVertical: 5 },
  footBar: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', width: '100%', maxWidth: 1240, alignSelf: 'center', paddingHorizontal: 24, paddingVertical: 16, flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  footSmall: { fontFamily: fonts.body, fontSize: 12, color: 'rgba(255,255,255,0.55)' },
});
