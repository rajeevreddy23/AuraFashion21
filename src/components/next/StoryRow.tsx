import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, GENZ } from '@/theme';
import { useShop } from '@/store/useShop';
import { useStories } from '@/smart/stories';
import { FromTop, hasCut, INK, Jharokha, Pinned } from './kit';

/** Story covers: small palace windows in Classic, bright rounded squares in Gen-Z. A ring marks what is still unseen. */
export function StoryRow({ pad = 0, wall = colors.surface }: { pad?: number; wall?: string }) {
  const stories = useStories();
  const seen = useShop((s) => s.seen);
  const wide = useWindowDimensions().width >= 900;
  if (!stories.length) return null;
  const w = GENZ ? (wide ? 100 : 76) : wide ? 116 : 84, h = GENZ ? w : Math.round(w * 1.32);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -pad }} contentContainerStyle={{ paddingHorizontal: pad, gap: wide ? 24 : 14, flexGrow: 1, justifyContent: wide ? 'center' : 'flex-start' }}>
      {stories.map((x) => {
        const old = seen.includes(x.id);
        return (
          <Pressable key={x.id} onPress={() => router.push({ pathname: '/stories', params: { s: x.id } })} style={({ pressed }) => [{ width: w, opacity: pressed ? 0.8 : 1 }]} accessibilityRole="button" accessibilityLabel={`${x.name} story, ${x.slides.length} slides${old ? ', seen' : ''}`}>
            {GENZ ? (
              <View style={[s.ring, { height: w, borderColor: old ? colors.outlineVariant : colors.primary }]}>
                {hasCut(x.cover) ? <Pinned src={x.cover} bg={x.bg} style={{ flex: 1, borderRadius: 20 }} /> : <View style={{ flex: 1, borderRadius: 20, overflow: 'hidden' }}><FromTop src={x.cover} ratio={2.346} zoom={1.25} shift={0.07} /></View>}
              </View>
            ) : (
              <Jharokha w={w} h={h} wall={wall} line={old ? colors.outlineVariant : colors.maroon}><FromTop src={x.cover} ratio={x.cover.startsWith('blossom') ? 1.25 : x.cover.startsWith('emerald') ? 1.939 : 2.37} zoom={1.12} shift={x.cover.startsWith('blossom') ? 0 : 0.03} /></Jharokha>
            )}
            <Text style={s.name} numberOfLines={1}>{x.name}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
const s = StyleSheet.create({
  ring: { borderRadius: 26, borderWidth: 2.5, padding: 3 },
  name: { fontFamily: GENZ ? fonts.bodySemi : fonts.bodyMedium, fontSize: 12.5, color: INK, textAlign: 'center', marginTop: 7 },
});
