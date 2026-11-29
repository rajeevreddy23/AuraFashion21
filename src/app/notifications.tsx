import React from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { colors } from '@/theme';
import { BackHeader, Card, Divider, Row, Screen, T } from '@/components/ui';
import { Icon } from '@/components/Icon';

const ITEMS = [
  { icon: 'auto_awesome', title: 'Your try-on is ready', body: 'Royal Zari Bridal Lehenga Set — tap to view. Auto-deletes in 24h.', when: '2m', go: '/tryon/result' },
  { icon: 'gavel', title: 'New stitching bid', body: 'Shree Boutique Studio quoted ₹12,800 for your bridal lehenga.', when: '1h', go: '/custom/bids' },
  { icon: 'local_shipping', title: 'Fabric picked up', body: 'Delhivery picked up your fabric for order AF-8942.', when: '3h', go: '/orders/logistics' },
  { icon: 'account_balance_wallet', title: 'Refund credited', body: '₹9 returned to wallet — a try-on did not complete.', when: '1d', go: '/wallet' },
];

export default function Notifications() {
  return (
    <Screen header={<BackHeader title="Notifications" />}>
      <Card style={{ paddingVertical: 4, marginTop: 12 }}>
        {ITEMS.map((n, i) => (
          <View key={n.title}>
            <Pressable onPress={() => router.push(n.go)}>
              <Row gap={12} style={{ paddingVertical: 12, alignItems: 'flex-start' }}>
                <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={n.icon} size={20} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <T v="titleSm">{n.title}</T>
                  <T v="bodySm" color={colors.onSurfaceVariant}>{n.body}</T>
                </View>
                <T v="labelSm" color={colors.outline}>{n.when}</T>
              </Row>
            </Pressable>
            {i < ITEMS.length - 1 ? <Divider /> : null}
          </View>
        ))}
      </Card>
    </Screen>
  );
}
