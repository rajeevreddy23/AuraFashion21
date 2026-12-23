import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { BackHeader, Button, Notice, Screen, T } from '@/components/ui';
import { colors } from '@/theme';
import { BoughtCard, CustomOrderCard } from '@/components/OrderBits';
import { TestNote } from '@/components/TestNote';
import { useCatalogue } from '@/components/home/StoreFront';
import { Empty, Head } from '@/components/next/kit';
import { Grid } from '@/components/next/Grid';
import { isOpen, useCustomOrders, useOrderList } from '@/services/customOrders';
import { useApp } from '@/store/useApp';
import { useShop } from '@/store/useShop';

/** Everything this shopper has ordered or asked to be made, newest first. */
export default function Orders() {
  const { list, state, refresh } = useOrderList('customer');
  const bought = useCustomOrders((s) => s.bought);
  const products = useApp((s) => s.products);
  const recent = useShop((s) => s.recent);
  const catalogue = useCatalogue();
  const waiting = list.filter((o) => isOpen(o.status));
  const rest = [...list.filter((o) => !isOpen(o.status)).map((o) => ({ at: o.createdAt, id: o.id, node: <CustomOrderCard o={o} /> })), ...bought.map((o) => ({ at: o.at, id: o.id, node: <BoughtCard o={o} /> }))].sort((a, b) => b.at - a.at);
  const none = !list.length && !bought.length;
  const seen = recent.flatMap((id) => products.find((p) => p.id === id) ?? []);

  return (
    <Screen header={<BackHeader title="My Orders" />}>
      {state === 'failed' ? (
        <View style={{ marginTop: 14, gap: 10 }}>
          <Notice tone="maroon" icon="cloud_off" text="Your stitching orders could not be loaded. Sign in, or check your connection and try again." />
          <Button title="Try again" icon="refresh" kind="outline" onPress={refresh} />
        </View>
      ) : null}
      {state === 'loading' ? <T v="bodyMd" color={colors.onSurfaceVariant} style={{ marginTop: 24, textAlign: 'center' }}>Loading your orders…</T> : null}
      {none && state === 'ready' ? (
        <>
          <Empty icon="receipt_long" title="No orders yet" text="Pieces you buy and outfits you have stitched will be tracked here, step by step.">
            <Button title="Start shopping" icon="shopping_bag" onPress={() => router.push('/(tabs)/shop')} />
            <Button title="Have one stitched" icon="content_cut" kind="outline" onPress={() => router.push('/custom/request')} />
          </Empty>
          <View style={{ marginTop: 12 }}>
            <Head title={seen.length ? 'You were looking at' : 'Start with these'} more={() => router.push('/(tabs)/shop')} />
            <Grid items={(seen.length ? seen : catalogue).slice(0, 10)} />
          </View>
        </>
      ) : null}
      {!none ? <TestNote about="order" style={{ marginTop: 12 }} /> : null}
      {waiting.length ? (
        <View style={{ marginTop: 18, gap: 12 }}>
          <T v="titleLg">Quotes</T>
          {waiting.map((o) => <CustomOrderCard key={o.id} o={o} />)}
        </View>
      ) : null}
      {rest.length ? (
        <View style={{ marginTop: 18, gap: 12 }}>
          <T v="titleLg">Orders</T>
          {rest.map((x) => <React.Fragment key={x.id}>{x.node}</React.Fragment>)}
        </View>
      ) : null}
      {!none ? <Button title="Request a custom stitching quote" icon="design_services" kind="outline" style={{ marginTop: 16 }} onPress={() => router.push('/custom/request')} /> : null}
    </Screen>
  );
}
