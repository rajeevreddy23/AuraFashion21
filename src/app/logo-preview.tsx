import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { AnimatedMonogram } from '@/components/Monogram';
export default function LogoPreview() {
  const [k, setK] = useState(0);
  return (
    <Pressable onPress={() => setK(k + 1)} style={{ flex: 1, backgroundColor: '#FBF7F2', alignItems: 'center', justifyContent: 'center' }}>
      <View><AnimatedMonogram key={k} size={104} /></View>
    </Pressable>
  );
}
