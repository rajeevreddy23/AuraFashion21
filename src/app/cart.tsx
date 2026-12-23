import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Card, Divider, Field, IconBtn, Notice, Num, Radio, Row, Screen, StepBar, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { useCatalogue } from '@/components/home/StoreFront';
import { Empty, Head } from '@/components/next/kit';
import { Grid } from '@/components/next/Grid';
import { useApp } from '@/store/useApp';
import { COMMERCE, rupee } from '@/config/pricing';
import { payments } from '@/services/api';
import { newOrderId, TEST_MODE, useCustomOrders } from '@/services/customOrders';
import { TestNote } from '@/components/TestNote';
import { measured } from '@/smart/size';
import { cleanText, isIndianMobile, isPin } from '@/services/security';
import { ensureVerified } from '@/services/verify';

export default function Cart() {
  const cart = useApp((s) => s.cart);
  const products = useApp((s) => s.products);
  const remove = useApp((s) => s.removeFromCart);
  const clear = useApp((s) => s.clearCart);
  const m = useApp((s) => s.measurements);
  const addBought = useCustomOrders((s) => s.addBought);
  const list = useCatalogue();
  const wish = useApp((s) => s.wishlist);
  const saved = wish.flatMap((id) => products.find((p) => p.id === id) ?? []);
  const [step, setStep] = useState(1);
  const [addr, setAddr] = useState({ name: '', phone: '', line: '', pin: '' });
  const [method, setMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [busy, setBusy] = useState(false);

  const items = cart
    .map((c) => {
      const p = products.find((x) => x.id === c.productId);
      const v = p?.variants.find((x) => x.id === c.variantId) ?? p?.variants[0];
      // a piece with no price yet cannot be bought, however it got into the bag
      return p && v && p.price !== undefined ? { ...c, p, v, unit: p.price + v.extra, unitMrp: (p.mrp ?? p.price) + v.extra } : null;
    })
    .filter((x): x is NonNullable<typeof x> => !!x);
  // Display only — the server recomputes the total from its own price table.
  const sub = items.reduce((s, x) => s + x.unit * x.qty, 0);
  const mrp = items.reduce((s, x) => s + x.unitMrp * x.qty, 0);
  const ship = sub >= COMMERCE.freeShippingAbove || sub === 0 ? 0 : COMMERCE.shippingFee;
  const total = sub + ship;

  const pay = async () => {
    if (!(await ensureVerified())) return;
    setBusy(true);
    try {
      const to = { name: cleanText(addr.name, 60), line: cleanText(addr.line, 200), pin: addr.pin };
      const r = await payments.checkout(items.map((x) => ({ productId: x.productId, variantId: x.v.id, size: x.size, qty: x.qty })), { ...to, phone: addr.phone });
      if (!r.ok) return;
      const id = TEST_MODE ? newOrderId() : r.orderId;
      addBought({ id, at: Date.now(), test: TEST_MODE, shipping: ship, total, to, items: items.map((x) => ({ productId: x.productId, variantId: x.v.id, title: x.p.title, image: x.v.image, size: x.size, qty: x.qty, price: x.unit })) });
      clear();
      toast(TEST_MODE ? 'Test order saved. No money was taken' : `Order ${id} placed`);
      router.replace(`/orders/${id}`);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!items.length)
    return (
      <Screen header={<BackHeader title="Shopping Bag" />}>
        <Empty icon="shopping_bag" title="Your bag is empty" text={saved.length ? 'Your saved pieces are below, ready to add.' : 'Say what you need in your own words, or swipe a few looks and get picks made for you.'}>
          <Button title="Search the shop" icon="search" onPress={() => router.push('/search')} />
          <Button title="Find your style" icon="style" kind="outline" onPress={() => router.push('/match')} />
        </Empty>
        <View style={{ marginTop: 12 }}>
          <Head title={saved.length ? 'From your wishlist' : 'Start with these'} more={() => router.push(saved.length ? '/wishlist' : '/(tabs)/shop')} />
          <Grid items={(saved.length ? saved : list).slice(0, 10)} />
        </View>
      </Screen>
    );

  return (
    <Screen
      header={<BackHeader title="Shopping Bag" sub={`${items.length} item${items.length > 1 ? 's' : ''}`} />}
      footer={
        <Row style={{ justifyContent: 'space-between' }} gap={14}>
          <View>
            <T v="labelMd" color={colors.onSurfaceVariant}>Total</T>
            <Num v="headlineMd">{rupee(total)}</Num>
          </View>
          {step < 3 ? (
            <Button
              title={step === 1 ? 'Continue' : 'Continue to Pay'}
              iconRight="arrow_forward"
              style={{ flex: 1 }}
              onPress={() => {
                if (step === 1 && sub < COMMERCE.minOrder) return toast(`Minimum order is ${rupee(COMMERCE.minOrder)}`);
                if (step === 2 && (cleanText(addr.name).length < 2 || !isIndianMobile(addr.phone) || cleanText(addr.line).length < 8 || !isPin(addr.pin))) return toast('Enter name, valid 10-digit mobile, full address and 6-digit PIN');
                setStep(step + 1);
              }}
            />
          ) : (
            <Button title={TEST_MODE ? 'Place a test order' : `Pay ${rupee(total)}`} icon="lock" loading={busy} style={{ flex: 1 }} onPress={pay} />
          )}
        </Row>
      }
    >
      <StepBar step={step} steps={['Review Bag', 'Address', 'Pay']} />

      {step === 1 && (
        <View style={{ gap: 12 }}>
          {items.map((x) => (
            <Card key={x.productId + x.v.id + x.size}>
              <Row gap={12} style={{ alignItems: 'flex-start' }}>
                <Photo src={x.v.image} label="" rounded={radius.base} style={{ width: 80, height: 104 }} />
                <View style={{ flex: 1, gap: 3 }}>
                  <T v="labelMd" color={colors.secondary}>{x.p.boutique}</T>
                  <T v="titleSm">{x.p.title}</T>
                  <Row gap={6}><Tag label={`Size ${x.size}`} /><Tag label={`Qty ${x.qty}`} /><Tag label="Ready-to-Wear" color={colors.primary} bg={colors.primarySoft} /></Row>
                  <T v="bodySm" color={colors.onSurfaceVariant}>{x.v.name}</T>
                  <Row gap={8}><Num v="titleLg">{rupee(x.unit)}</Num>{x.p.mrp ? <Num v="bodySm" color={colors.outline} style={{ textDecorationLine: 'line-through' }}>{rupee(x.unitMrp)}</Num> : null}</Row>
                </View>
                <IconBtn name="close" size={18} onPress={() => remove(x.productId, x.v.id)} />
              </Row>
            </Card>
          ))}
          <Card>
            <Row style={{ justifyContent: 'space-between' }}><T v="bodyMd" color={colors.onSurfaceVariant}>Bag MRP</T><Num v="bodyMd">{rupee(mrp)}</Num></Row>
            <Row style={{ justifyContent: 'space-between', marginTop: 6 }}><T v="bodyMd" color={colors.onSurfaceVariant}>Discount</T><Num v="bodyMd" color={colors.success}>−{rupee(mrp - sub)}</Num></Row>
            <Row style={{ justifyContent: 'space-between', marginTop: 6 }}><T v="bodyMd" color={colors.onSurfaceVariant}>Delivery</T><Num v="bodyMd">{ship ? rupee(ship) : 'Free'}</Num></Row>
            <Divider style={{ marginVertical: 10 }} />
            <Row style={{ justifyContent: 'space-between' }}><T v="titleLg">Total</T><Num v="titleLg">{rupee(total)}</Num></Row>
            {ship ? <T v="bodySm" color={colors.primary} style={{ marginTop: 6 }}>Add {rupee(COMMERCE.freeShippingAbove - sub)} more for free delivery</T> : null}
          </Card>
        </View>
      )}

      {step === 2 && (
        <View style={{ gap: 12 }}>
          <Field label="Full name" value={addr.name} onChangeText={(t) => setAddr({ ...addr, name: t })} icon="person" />
          <Field label="Mobile" value={addr.phone} onChangeText={(t) => setAddr({ ...addr, phone: t.replace(/\D/g, '').slice(0, 10) })} keyboardType="phone-pad" icon="call" />
          <Field label="House, street, area" value={addr.line} onChangeText={(t) => setAddr({ ...addr, line: t })} icon="home" />
          <Field label="PIN code" value={addr.pin} onChangeText={(t) => setAddr({ ...addr, pin: t.replace(/\D/g, '').slice(0, 6) })} keyboardType="number-pad" icon="pin_drop" />
          <Card>
            <Row gap={8}><Icon name="straighten" color={colors.primary} /><T v="titleSm">{measured(m) ? 'Your measurements go with the order' : 'No measurements saved yet'}</T></Row>
            <Num v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 4 }}>{measured(m) ? `Bust ${m.bust}, waist ${m.waist}, hip ${m.hip} cm. Boutiques use this for free hem adjustment.` : 'Your order goes by the size you picked. Add your measurements in Profile for a hem adjustment.'}</Num>
          </Card>
        </View>
      )}

      {step === 3 && (
        <View style={{ gap: 10 }}>
          {([
            ['upi', 'account_balance_wallet', 'UPI', 'Google Pay, PhonePe, Paytm, BHIM'],
            ['card', 'credit_card', 'Credit / Debit Card', 'Visa, Mastercard, RuPay'],
            ['netbanking', 'account_balance', 'Net Banking', 'All major Indian banks'],
          ] as const).map(([k, i, t, s]) => (
            <Card key={k} selected={method === k} onPress={() => setMethod(k)}>
              <Row gap={12}>
                <Icon name={i} />
                <View style={{ flex: 1 }}><T v="titleSm">{t}</T><T v="bodySm" color={colors.onSurfaceVariant}>{s}</T></View>
                <Radio on={method === k} />
              </Row>
            </Card>
          ))}
          <TestNote about="pay" />
          <Notice icon="verified_user" title="Secure payment" text="Payments are processed by Razorpay. Your card or UPI details never touch Dressmate servers. Custom-stitching orders are held in escrow until you approve each step." />
        </View>
      )}
    </Screen>
  );
}

export const st = StyleSheet.create({});
