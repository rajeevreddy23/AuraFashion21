/**
 * Site navigation.
 *  - Laptop / desktop web (width ≥ 900): a top navbar on every page + a full website footer.
 *  - Phone: solid bottom tabs (shopper tabs in (tabs)/_layout, boutique tabs here) and a Home button in inner-page headers.
 */
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '@/theme';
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
export const homeFor = (path: string) => (areaFor(path) === 'boutique' ? '/boutique' : '/(tabs)');

type Link = { label: string; href: string; icon: string; match: (p: string) => boolean };
const SHOP_LINKS: Link[] = [
  { label: 'Home', href: '/(tabs)', icon: 'home', match: (p) => p === '/' || p === '/index' },
  { label: 'Shop', href: '/(tabs)/shop', icon: 'storefront', match: (p) => p.startsWith('/shop') || p.startsWith('/product') },
  { label: 'Design', href: '/(tabs)/design', icon: 'draw', match: (p) => p.startsWith('/design') || p.startsWith('/studio') },
  { label: 'Try-on', href: '/tryon/share', icon: 'auto_awesome', match: (p) => p.startsWith('/tryon') },
  { label: 'Social', href: '/(tabs)/community', icon: 'people', match: (p) => p.startsWith('/community') },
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

/* ------------------------------------------------------------------ Traditional ⇄ Modern collection switch */
export function StyleSwitch({ dark = false, compact = false }: { dark?: boolean; compact?: boolean }) {
  const mode = useApp((s) => s.styleMode);
  const set = useApp((s) => s.setStyleMode);
  const opts = [
    { k: 'traditional' as const, label: 'Traditional', icon: 'local_florist', on: colors.primary },
    { k: 'modern' as const, label: 'Modern', icon: 'bolt', on: '#FF2E93' },
  ];
  return (
    <View style={[st.sw, dark && st.swDark, compact && { padding: 3 }]} accessibilityRole="radiogroup" accessibilityLabel="Collection">
      {opts.map((o) => {
        const active = mode === o.k;
        return (
          <Pressable key={o.k} onPress={() => set(o.k)} style={[st.swItem, compact && { paddingHorizontal: 11, paddingVertical: 7 }, active && { backgroundColor: o.on }]} accessibilityRole="radio" accessibilityState={{ checked: active }} accessibilityLabel={`${o.label} collection`}>
            <Icon name={o.icon} size={compact ? 15 : 17} color={active ? '#fff' : dark ? 'rgba(255,255,255,0.75)' : colors.onSurfaceVariant} />
            <Text style={[st.swT, compact && { fontSize: 12.5 }, { color: active ? '#fff' : dark ? 'rgba(255,255,255,0.75)' : colors.onSurfaceVariant }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ------------------------------------------------------------------ top navbar (laptop) */
export function TopNav({ area }: { area: Exclude<NavArea, 'none'> }) {
  const path = usePathname();
  const cart = useApp((s) => s.cart.reduce((n, c) => n + c.qty, 0));
  const switchView = useApp((s) => s.switchView);
  const roles = useApp((s) => s.roles ?? []);
  const links = area === 'boutique' ? BOUTIQUE_LINKS : SHOP_LINKS;
  return (
    <View style={st.top}>
      <View style={st.topIn}>
        <Pressable onPress={() => go(area === 'boutique' ? '/boutique' : '/(tabs)')} style={st.brandRow} accessibilityLabel="AURA home">
          <View style={st.mono}><Text style={st.monoT}>A</Text></View>
          <View>
            <Text style={st.brand}>aura</Text>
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
              <StyleSwitch compact />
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
              <Pressable onPress={() => { switchView('shopper'); go('/(tabs)'); }} style={st.switch}><Text style={st.switchT}>Shop as customer</Text></Pressable>
            </>
          )}
        </View>
      </View>
    </View>
  );
}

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
        { h: 'Shop', l: [['All dresses', '/(tabs)/shop'], ['Try any dress', '/tryon/share'], ['Cart', '/cart'], ['Wishlist', '/(tabs)/profile']] },
        { h: 'Create', l: [['Design studio', '/(tabs)/design'], ['Free sketch', '/studio/sketch?template=custom'], ['Get it stitched', '/custom/request']] },
        { h: 'You', l: [['Orders', '/orders'], ['Wallet', '/wallet'], ['Account', '/(tabs)/profile'], ['Notifications', '/notifications']] },
      ];
  return (
    <View style={st.foot}>
      <View style={st.footIn}>
        <View style={{ flex: 1.3, minWidth: 220 }}>
          <Text style={st.footBrand}>aura</Text>
          <Text style={st.footTag}>{area === 'boutique' ? 'Your boutique, online. Bids, orders and escrow payouts in one place.' : 'build your aura with fashion ✦ try it, design it, get it stitched.'}</Text>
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
        <Text style={st.footSmall}>© {new Date().getFullYear()} AURA Studios · Made in India</Text>
        <Text style={st.footSmall}>Privacy · Terms · Help</Text>
      </View>
    </View>
  );
}

const shadowTop = Platform.OS === 'web' ? ({ boxShadow: '0 4px 18px rgba(43,18,48,0.06)' } as object) : {};
const st = StyleSheet.create({
  top: { backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: colors.hairline, zIndex: 10, ...shadowTop },
  topIn: { width: '100%', maxWidth: 1240, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, height: 68, gap: 16 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mono: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-6deg' }] },
  monoT: { fontFamily: fonts.display, fontSize: 20, color: '#FFD84D' },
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
  sw: { flexDirection: 'row', backgroundColor: colors.surfaceContainer, borderRadius: 999, padding: 4, gap: 2, alignSelf: 'flex-start' },
  swDark: { backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  swItem: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999 },
  swT: { fontFamily: fonts.bodyBold, fontSize: 13.5 },
  btabs: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: 6 },
  btab: { flex: 1, alignItems: 'center', gap: 3 },
  btabIcon: { width: 48, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  btabIconOn: { backgroundColor: colors.primary },
  btabT: { fontSize: 10.5, fontFamily: fonts.bodyMedium, color: colors.onSurfaceVariant },
  foot: { backgroundColor: colors.night, marginTop: 40 },
  footIn: { width: '100%', maxWidth: 1240, alignSelf: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 32, paddingHorizontal: 24, paddingTop: 44, paddingBottom: 28 },
  footBrand: { fontFamily: fonts.display, fontSize: 34, letterSpacing: -1.5, color: '#FFD84D' },
  footTag: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, color: 'rgba(255,255,255,0.75)', marginTop: 6, maxWidth: 300 },
  trust: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16 },
  trustT: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.goldLight },
  footH: { fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase', color: '#FFB3D1', marginBottom: 12 },
  footL: { fontFamily: fonts.body, fontSize: 14, color: 'rgba(255,255,255,0.85)', paddingVertical: 5 },
  footBar: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', width: '100%', maxWidth: 1240, alignSelf: 'center', paddingHorizontal: 24, paddingVertical: 16, flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  footSmall: { fontFamily: fonts.body, fontSize: 12, color: 'rgba(255,255,255,0.55)' },
});
