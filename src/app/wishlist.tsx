/** Everything the shopper saved, with the total, what is on offer, and one tap to try, compare or share. */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, GENZ } from '@/theme';
import { BackHeader, Button, Chip, IconBtn, Row, Screen, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { off, ProductRail, useCatalogue } from '@/components/home/StoreFront';
import { Grid } from '@/components/next/Grid';
import { CompareTray } from '@/components/next/CompareTray';
import { Empty, INK, MUTED } from '@/components/next/kit';
import { shareLink } from '@/smart/share';
import { goesWith } from '@/smart/pairing';
import { rupee } from '@/config/pricing';
import { NO_PRICE, priceText } from '@/data/price';
import { useApp } from '@/store/useApp';
import { useShop } from '@/store/useShop';

export default function Wishlist() {
  const ids = useApp((s) => s.wishlist);
  const products = useApp((s) => s.products);
  const compare = useShop((s) => s.compare);
  const toggleCompare = useShop((s) => s.toggleCompare);
  const list = useCatalogue();
  const [cat, setCat] = useState('All');
  const saved = useMemo(() => [...ids].reverse().flatMap((id) => products.find((p) => p.id === id) ?? []), [ids, products]);
  const cats = useMemo(() => ['All', ...new Set(saved.map((p) => p.category as string))], [saved]);
  const active = cats.includes(cat) ? cat : 'All';
  const shown = active === 'All' ? saved : saved.filter((p) => p.category === active);
  const total = shown.reduce((s, p) => s + (p.price ?? 0), 0);
  const unpriced = shown.filter((p) => p.price === undefined).length;
  const less = shown.reduce((s, p) => s + (off(p) ? p.mrp! - p.price! : 0), 0);
  const more = useMemo(() => (saved[0] ? goesWith(saved[0], list.filter((p) => !ids.includes(p.id))) : []), [saved, list, ids]);

  return (
    <Screen header={<BackHeader title={GENZ ? 'Saved fits' : 'Your wishlist'} right={saved.length ? <IconBtn name="share" accessibilityLabel="Share your wishlist as text" onPress={() => shareLink('My Dressmate wishlist', '/shop', `My Dressmate wishlist\n${saved.slice(0, 12).map((p) => `${p.title}, ${priceText(p)}`).join('\n')}`)} /> : undefined} />} footer={compare.length ? <CompareTray /> : undefined}>
      {!saved.length ? (
        <Empty icon="favorite_border" title={GENZ ? 'No saves yet' : 'Nothing saved yet'} text="Tap the heart on any piece and it waits for you here, even after you close the app.">
          <Button title="Find your style" onPress={() => router.push('/match')} small />
          <Button title="Browse the shop" kind="outline" small onPress={() => router.push('/(tabs)/shop')} />
        </Empty>
      ) : (
        <>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end', marginVertical: 12, flexWrap: 'wrap' }} gap={12}>
            <View>
              <Text style={s.total}>{unpriced === shown.length ? NO_PRICE : rupee(total)}</Text>
              <Text style={s.sub}>{shown.length} {shown.length === 1 ? 'piece' : 'pieces'}{less ? `, ${rupee(less)} below MRP` : ''}{unpriced && unpriced < shown.length ? `, ${unpriced} with no price yet` : ''}</Text>
            </View>
            {cats.length > 2 ? <Row gap={6} style={{ flexWrap: 'wrap' }}>{cats.map((c) => <Chip key={c} label={c} active={active === c} onPress={() => setCat(c)} />)}</Row> : null}
          </Row>
          <Grid items={shown} note={(p) => {
            const on = compare.includes(p.id);
            return (
              <Pressable onPress={() => { if (!toggleCompare(p.id)) toast('You can compare three pieces at a time'); }} style={s.cmp} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`Compare ${p.title}`}>
                <Icon name={on ? 'check_box' : 'check_box_outline_blank'} size={20} color={on ? colors.primary : MUTED} /><Text style={s.cmpT}>Compare</Text>
              </Pressable>
            );
          }} />
          {more.length ? <View style={{ marginTop: 12 }}><ProductRail title="Goes with your saves" sub={`Picked to sit well beside ${saved[0].title}`} items={more} /></View> : null}
        </>
      )}
    </Screen>
  );
}
const s = StyleSheet.create({
  total: { fontFamily: GENZ ? fonts.display : fonts.serif, fontSize: 40, lineHeight: 44, color: INK, letterSpacing: GENZ ? -1.5 : 0 },
  sub: { fontFamily: fonts.body, fontSize: 14, color: MUTED },
  cmp: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 40 },
  cmpT: { fontFamily: fonts.bodySemi, fontSize: 13, color: INK },
});
