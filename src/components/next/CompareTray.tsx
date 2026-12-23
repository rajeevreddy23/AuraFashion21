/** The pieces picked for comparing, shown at the foot of the page until they are compared or cleared. */
import React from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { colors } from '@/theme';
import { Button, Row } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { useApp } from '@/store/useApp';
import { useShop } from '@/store/useShop';

export function CompareTray() {
  const ids = useShop((s) => s.compare);
  const { toggleCompare, clearCompare } = useShop.getState();
  const products = useApp((s) => s.products);
  return (
    <Row gap={10}>
      {ids.map((id) => {
        const p = products.find((x) => x.id === id);
        return p ? (
          <Pressable key={id} onPress={() => toggleCompare(id)} accessibilityRole="button" accessibilityLabel={`Remove ${p.title} from compare`}>
            <Photo src={p.image} label={p.title} rounded={8} style={{ width: 40, height: 50 }} />
            <View style={{ position: 'absolute', right: -5, top: -5, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.onSurface, alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={12} color="#fff" /></View>
          </Pressable>
        ) : null;
      })}
      <View style={{ flex: 1 }} />
      <Button title="Clear" kind="ghost" small onPress={clearCompare} />
      <Button title={ids.length < 2 ? 'Add one more' : `Compare ${ids.length}`} small disabled={ids.length < 2} onPress={() => router.push('/compare')} />
    </Row>
  );
}
