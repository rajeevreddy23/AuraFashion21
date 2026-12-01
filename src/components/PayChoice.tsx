/** Shows the exact cost before a paid operation and lets the user choose wallet credit or a one-time payment. */
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius } from '@/theme';
import { Row, T } from './ui';
import { Icon } from './Icon';
import { useApp } from '@/store/useApp';
import { rupee } from '@/config/pricing';

export function PayChoice({ price, value, onChange, note }: { price: number; value: 'wallet' | 'razorpay'; onChange: (v: 'wallet' | 'razorpay') => void; note?: string }) {
  const wallet = useApp((s) => s.wallet);
  const low = wallet < price;
  // never leave a disabled option selected: switch to one-time payment when the wallet can't cover it
  useEffect(() => { if (low && value === 'wallet') onChange('razorpay'); }, [low, value, onChange]);
  const opt = (k: 'wallet' | 'razorpay', title: string, sub: string, icon: string, disabled?: boolean) => (
    <Pressable onPress={() => !disabled && onChange(k)} style={[st.opt, value === k && st.on, disabled && { opacity: 0.45 }]} accessibilityState={{ selected: value === k, disabled }}>
      <Icon name={icon} size={20} color={value === k ? colors.charcoal : colors.onSurfaceVariant} />
      <View style={{ flex: 1 }}>
        <T v="titleSm">{title}</T>
        <T v="bodySm" color={colors.onSurfaceVariant}>{sub}</T>
      </View>
      <View style={[st.radio, value === k && st.radioOn]} />
    </Pressable>
  );
  return (
    <View style={st.box}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <T v="eyebrow" color={colors.onSurfaceVariant}>You pay</T>
        <T v="headlineMd">{rupee(price)}</T>
      </Row>
      {note ? <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 2 }}>{note}</T> : null}
      <View style={{ gap: 8, marginTop: 12 }}>
        {opt('wallet', 'Dressmate wallet', low ? `Balance ${rupee(wallet)} — top up first` : `Balance ${rupee(wallet)} • refunded if it fails`, 'account_balance_wallet', low)}
        {opt('razorpay', 'Pay once (UPI / card)', 'Only this item. No subscription.', 'credit_card')}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  box: { backgroundColor: colors.surfaceLowest, borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.hairline },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.hairline },
  on: { borderColor: colors.charcoal, backgroundColor: colors.ivory },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.outlineVariant },
  radioOn: { borderColor: colors.charcoal, borderWidth: 6 },
});
