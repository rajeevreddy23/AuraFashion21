import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts } from '@/theme';
import { BackHeader, Button, Card, Divider, Row, Screen, T } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Empty } from '@/components/next/kit';
import { ago } from '@/smart/orders';
import { useNotices } from '@/services/notices';
import { useApp } from '@/store/useApp';
import { useShop } from '@/store/useShop';

/** What really happened on this account. Nothing is listed until something does. */
export default function Notifications() {
  const { items, readAt } = useNotices();
  const markRead = useShop((s) => s.markRead);
  const boutique = useApp((s) => s.role === 'boutique');
  // what was new when the page opened stays marked while it is being read
  const [before] = useState(readAt);
  useEffect(() => { if (items.length) markRead(); }, [items.length, markRead]);

  return (
    <Screen header={<BackHeader title="Notifications" />}>
      {items.length ? (
        <Card style={{ paddingVertical: 4, marginTop: 12 }}>
          {items.map((n, i) => {
            const fresh = n.at > before;
            return (
              <View key={n.id}>
                <Pressable onPress={() => router.push(n.href as never)} accessibilityRole="link" accessibilityLabel={`${fresh ? 'New. ' : ''}${n.title}. ${n.body}`}>
                  <Row gap={12} style={{ paddingVertical: 12, alignItems: 'flex-start' }}>
                    <View style={st.ic}><Icon name={n.icon} size={20} color={colors.primary} />{fresh ? <View style={st.dot} /> : null}</View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <T v="titleSm" style={fresh ? { fontFamily: fonts.bodyBold } : undefined}>{n.title}</T>
                      <T v="bodySm" color={colors.onSurfaceVariant}>{n.body}</T>
                    </View>
                    <T v="labelSm" color={colors.outline}>{ago(n.at)}</T>
                  </Row>
                </Pressable>
                {i < items.length - 1 ? <Divider /> : null}
              </View>
            );
          })}
        </Card>
      ) : boutique ? (
        <Empty icon="notifications_none" title="Nothing needs you right now" text="New stitching requests, payments and fabric on its way to you will show up here.">
          <Button title="Go to the dashboard" onPress={() => router.replace('/boutique')} />
        </Empty>
      ) : (
        <Empty icon="notifications_none" title="You are all caught up" text="Quotes, order updates, finished try-ons and reminders for your occasions will show up here.">
          <Button title="Plan an occasion" icon="event" onPress={() => router.push('/planner')} />
          <Button title="Try on a dress" icon="checkroom" kind="outline" onPress={() => router.push('/tryon/share')} />
        </Empty>
      )}
    </Screen>
  );
}

const st = StyleSheet.create({
  ic: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', right: 0, top: 0, width: 11, height: 11, borderRadius: 6, backgroundColor: colors.maroon, borderWidth: 2, borderColor: '#fff' },
});
