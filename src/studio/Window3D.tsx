/**
 * 3D window of the CLO3D-style studio: the avatar wearing the garment from the 2D pattern window.
 * Edits in 2D flow in here (debounced), view / motion pills sit on the canvas.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius } from '@/theme';
import { Icon } from '@/components/Icon';
import { T } from '@/components/ui';
import type { GarmentSpec } from '@/sketch/types';
import { Body } from './model';
import { designFromSketch } from './fromSketch';
import Viewport3D from './Viewport3D';
import type { Motion, View3D } from './Garment3D';

const VIEWS: { k: View3D; l: string }[] = [
  { k: 'front', l: 'Front' },
  { k: 'side', l: 'Side' },
  { k: 'back', l: 'Back' },
  { k: '360', l: '360°' },
];
const MOTIONS: { k: Motion; l: string }[] = [
  { k: 'drape', l: 'Drape' },
  { k: 'walk', l: 'Walk' },
  { k: 'turn', l: 'Turn' },
  { k: 'twirl', l: 'Twirl' },
];

export default function Window3D({ spec, sex, skin, body, name, avatarStyle = 'mannequin' }: { spec: GarmentSpec; sex: 'f' | 'm'; skin: string; body: Partial<Body>; name: string; avatarStyle?: 'mannequin' | 'human' }) {
  const [view, setView] = useState<View3D>('front');
  const [motion, setMotion] = useState<Motion>('drape');
  const [playing, setPlaying] = useState(true);
  const [restartKey, setRestartKey] = useState(0);
  const [wire, setWire] = useState(false);

  // debounce 2D edits so dragging a slider never stalls the 3D window
  const [live, setLive] = useState({ spec, sex, skin, body, avatarStyle });
  useEffect(() => {
    const t = setTimeout(() => setLive({ spec, sex, skin, body, avatarStyle }), 220);
    return () => clearTimeout(t);
  }, [spec, sex, skin, body, avatarStyle]);
  const design = useMemo(() => designFromSketch(live.spec, { sex: live.sex, skin: live.skin, body: live.body, style: live.avatarStyle }, name), [live, name]);

  // drape settles for ~3 s then rests (saves battery); walk / twirl keep going until paused
  useEffect(() => {
    setRestartKey((n) => n + 1);
    setPlaying(true);
    if (motion !== 'drape') return;
    const t = setTimeout(() => setPlaying(false), 3200);
    return () => clearTimeout(t);
  }, [design, motion]);

  return (
    <View style={{ flex: 1, backgroundColor: '#E6E8EC' }}>
      <Viewport3D style={{ flex: 1 }} background="#E6E8EC" design={design} motion={motion} playing={playing} view={view} wireframe={wire} restartKey={restartKey} wind={1.2} />
      <View style={st.views} pointerEvents="box-none">
        {VIEWS.map((x) => (
          <Pressable key={x.k} onPress={() => setView(x.k)} style={[st.pill, view === x.k && st.pillOn]} accessibilityLabel={`${x.l} view`}>
            <T v="labelSm" color={view === x.k ? colors.white : colors.onSurface}>{x.l}</T>
          </Pressable>
        ))}
      </View>
      <View style={st.motion}>
        {MOTIONS.map((x) => (
          <Pressable key={x.k} onPress={() => setMotion(x.k)} style={[st.pill, motion === x.k && st.pillOn]}>
            <T v="labelSm" color={motion === x.k ? colors.white : colors.onSurface}>{x.l}</T>
          </Pressable>
        ))}
        <Pressable onPress={() => setPlaying((p) => !p)} style={st.pill} accessibilityLabel={playing ? 'Pause' : 'Play'}>
          <Icon name={playing ? 'pause' : 'play_arrow'} size={16} />
        </Pressable>
        <Pressable onPress={() => setWire((w) => !w)} style={[st.pill, wire && st.pillOn]} accessibilityLabel="Wireframe">
          <Icon name="grid_on" size={14} color={wire ? colors.white : colors.onSurface} />
        </Pressable>
      </View>
      <View style={st.tag} pointerEvents="none">
        <T v="labelSm" color={colors.onSurfaceVariant}>3D • drag to rotate</T>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  views: { position: 'absolute', top: 8, left: 8, flexDirection: 'row', gap: 4 },
  motion: { position: 'absolute', bottom: 8, left: 8, right: 8, flexDirection: 'row', gap: 4, justifyContent: 'center', flexWrap: 'wrap' },
  pill: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: radius.full, backgroundColor: 'rgba(251,249,246,0.92)', alignItems: 'center', justifyContent: 'center', minWidth: 34 },
  pillOn: { backgroundColor: colors.charcoal },
  tag: { position: 'absolute', top: 12, right: 10 },
});
