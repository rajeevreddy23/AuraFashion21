/**
 * 3D window of the CLO3D-style studio: the avatar wearing the garment from the 2D pattern window.
 * Edits in 2D flow in here (debounced), view / motion pills sit on the canvas.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { radius } from '@/theme';
import { colors } from '@/studio/atelier';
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

export default function Window3D({ spec, sex, skin, body, name, avatarStyle = 'human', drawing, side }: {
  spec: GarmentSpec; sex: 'f' | 'm'; skin: string; body: Partial<Body>; name: string; avatarStyle?: 'mannequin' | 'human';
  /** the 2D drawing layers (transparent SVGs) shown live on the garment */
  drawing?: { front?: string; back?: string };
  /** which side the 2D canvas is editing: the 3D window turns to match */
  side?: 'front' | 'back';
}) {
  const [view, setView] = useState<View3D>('front');
  const [ink, setInk] = useState(true);
  const hasInk = !!(drawing?.front || drawing?.back);
  // follow the 2D canvas: drawing on the Back view turns the model round
  useEffect(() => { if (side) setView((v) => (v === '360' || v === 'side' ? v : side)); }, [side]);
  // the drawing reaches 3D a moment after the stroke ends (cheap to rasterise, no cloth restart)
  const [inkLive, setInkLive] = useState(drawing);
  useEffect(() => { const t = setTimeout(() => setInkLive(drawing), 120); return () => clearTimeout(t); }, [drawing?.front, drawing?.back]);
  const inkProp = useMemo(() => (ink && inkLive ? { front: inkLive.front, back: inkLive.back } : undefined), [ink, inkLive]);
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
    <View style={{ flex: 1, backgroundColor: STAGE }}>
      <Viewport3D style={{ flex: 1 }} background={STAGE} design={design} motion={motion} playing={playing} view={view} wireframe={wire} restartKey={restartKey} wind={1.2} drawing={inkProp} />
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
          <Icon name={playing ? 'pause' : 'play_arrow'} size={16} color={colors.onSurface} />
        </Pressable>
        {hasInk && (
          <Pressable onPress={() => setInk((v) => !v)} style={[st.pill, ink && st.pillOn, { flexDirection: 'row', gap: 4 }]} accessibilityLabel={ink ? 'Hide drawing on the model' : 'Show drawing on the model'}>
            <Icon name="draw" size={14} color={ink ? colors.white : colors.onSurface} />
            <T v="labelSm" color={ink ? colors.white : colors.onSurface}>Ink</T>
          </Pressable>
        )}
        <Pressable onPress={() => setWire((w) => !w)} style={[st.pill, wire && st.pillOn]} accessibilityLabel="Wireframe">
          <Icon name="grid_on" size={14} color={wire ? colors.white : colors.onSurface} />
        </Pressable>
      </View>
      <View style={st.tag} pointerEvents="none">
        <T v="labelSm" color={colors.onSurfaceVariant}>{hasInk && ink ? '3D • your drawing is live on the model' : '3D • drag to rotate'}</T>
      </View>
    </View>
  );
}

/** the 3D stage matches the dark studio workspace */
const STAGE = '#1B1B1E';

const st = StyleSheet.create({
  views: { position: 'absolute', top: 8, left: 8, flexDirection: 'row', gap: 4 },
  motion: { position: 'absolute', bottom: 8, left: 8, right: 8, flexDirection: 'row', gap: 4, justifyContent: 'center', flexWrap: 'wrap' },
  pill: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: radius.full, backgroundColor: 'rgba(28,28,31,0.9)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center', minWidth: 34 },
  pillOn: { backgroundColor: colors.charcoal },
  tag: { position: 'absolute', top: 12, right: 10 },
});
