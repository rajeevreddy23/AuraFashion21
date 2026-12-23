import React from 'react';
import { View } from 'react-native';
import { useColumns } from '@/components/ui';
import { ProductCard } from '@/components/shop';
import { Product } from '@/data/mock';

/** Product cards in as many columns as the screen can hold. `note` adds a short line under a card. */
export function Grid({ items, note, max = 5 }: { items: Product[]; note?: (p: Product) => React.ReactNode; max?: number }) {
  const cols = useColumns(210, max);
  const rows: Product[][] = [];
  for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols));
  return (
    <View style={{ gap: 12 }}>
      {rows.map((r) => (
        <View key={r[0].id} style={{ flexDirection: 'row', gap: 12, alignItems: 'stretch' }}>
          {r.map((p) => <View key={p.id} style={{ flex: 1, minWidth: 0, gap: 6 }}><View style={{ flexGrow: 1 }}><ProductCard p={p} /></View>{note?.(p)}</View>)}
          {Array.from({ length: cols - r.length }, (_, i) => <View key={`gap${i}`} style={{ flex: 1 }} />)}
        </View>
      ))}
    </View>
  );
}
