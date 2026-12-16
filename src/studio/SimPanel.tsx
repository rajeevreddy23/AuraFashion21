/**
 * Simulation panel: live controls for the cloth physics (every control changes the running simulation)
 * and a fabric picker that swaps the physical material of the skirt or dupatta.
 */
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { radius } from '@/theme';
import { colors } from '@/studio/atelier';
import { LabeledSlider, Row, Segmented, T } from '@/components/ui';
import { Design, Fabric, FABRIC_PRESETS } from './model';
import { DEFAULT_SIM, SimQuality, SimResolution, SimSettings } from './physics/rig';
import { fabricPhysics } from './physics/cloth';

type Part = 'skirt' | 'dupatta';

/** swap the material but keep the design's colour, zari and embroidery */
export function withFabric(cur: Fabric, preset: Fabric): Fabric {
  return { ...preset, color: cur.color, zari: cur.zari, embroidery: cur.embroidery, embellishDensity: cur.embellishDensity };
}

export default function SimPanel({ design, settings, onChange, onPickFabric }: {
  design: Design;
  settings: SimSettings;
  onChange: (s: Partial<SimSettings>) => void;
  onPickFabric: (part: Part, preset: Fabric) => void;
}) {
  const [part, setPart] = useState<Part>(design.type === 'blouse' ? 'dupatta' : 'skirt');
  const cur = design.fabrics[part];
  const ph = fabricPhysics(cur);
  return (
    <View style={st.box}>
      <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <T color={colors.onSurface} v="titleSm">Cloth simulation</T>
        <Pressable onPress={() => onChange(DEFAULT_SIM)} accessibilityRole="button" accessibilityLabel="Reset simulation settings">
          <T v="labelLg" color={colors.primary}>Defaults</T>
        </Pressable>
      </Row>

      <T color={colors.onSurface} v="labelLg" style={{ marginBottom: 6 }}>Fabric</T>
      <Segmented small value={part} onChange={setPart} items={[{ key: 'skirt', label: design.type === 'saree' ? 'Saree' : 'Skirt' }, { key: 'dupatta', label: design.type === 'saree' ? 'Pallu' : 'Dupatta' }]} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 8 }}>
        {FABRIC_PRESETS.map((f) => {
          const on = f.sku === cur.sku;
          return (
            <Pressable key={f.sku} onPress={() => onPickFabric(part, f)} style={[st.fab, on && st.fabOn]} accessibilityRole="button" accessibilityLabel={`Use ${f.name}`} accessibilityState={{ selected: on }}>
              <View style={[st.sw, { backgroundColor: f.color, opacity: Math.max(0.45, f.opacity / 100) }]} />
              <T v="labelSm" numberOfLines={1} color={on ? colors.white : colors.onSurface}>{f.name.replace(/^(Pure |Silk )/, '')}</T>
              <T v="labelSm" color={on ? colors.white : colors.outline}>{f.gsm} gsm</T>
            </Pressable>
          );
        })}
      </ScrollView>
      <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginBottom: 12 }}>
        {cur.name}: {(ph.density * 1000).toFixed(0)} g/m², bending {cur.bending}/100, stretch {cur.warpStretch}/{cur.weftStretch}%, friction μ {cur.friction}
      </T>

      <LabeledSlider label="Speed" value={settings.speed} display={`${settings.speed.toFixed(2)}×`} min={0.25} max={2} step={0.05} onChange={(v) => onChange({ speed: v })} />
      <LabeledSlider label="Gravity" value={settings.gravity} display={`${settings.gravity.toFixed(1)} m/s²`} min={0} max={20} step={0.1} onChange={(v) => onChange({ gravity: v })} />
      <LabeledSlider label="Wind" value={settings.wind} display={`${settings.wind.toFixed(1)} m/s`} min={0} max={8} step={0.1} onChange={(v) => onChange({ wind: v })} />
      <LabeledSlider label="Gusts" value={settings.gust} display={`${Math.round(settings.gust * 100)}%`} min={0} max={1} step={0.05} onChange={(v) => onChange({ gust: v })} />
      <LabeledSlider label="Stretch" value={settings.stretch} display={`${settings.stretch.toFixed(2)}×`} min={0.25} max={4} step={0.05} onChange={(v) => onChange({ stretch: v })} hint="Higher lets the fabric give more" />
      <LabeledSlider label="Bend softness" value={settings.bend} display={`${settings.bend.toFixed(2)}×`} min={0.1} max={10} step={0.1} onChange={(v) => onChange({ bend: v })} hint="Higher folds more easily, lower is stiffer" />
      <LabeledSlider label="Damping" value={settings.damping} display={`${settings.damping.toFixed(2)}×`} min={0} max={3} step={0.05} onChange={(v) => onChange({ damping: v })} />

      <T color={colors.onSurface} v="labelLg" style={{ marginBottom: 6 }}>Solver quality</T>
      <Segmented<SimQuality> small value={settings.quality} onChange={(q) => onChange({ quality: q })} items={[{ key: 'draft', label: 'Draft' }, { key: 'standard', label: 'Standard' }, { key: 'high', label: 'High' }]} />
      <T color={colors.onSurface} v="labelLg" style={{ marginTop: 12, marginBottom: 6 }}>Mesh resolution</T>
      <Segmented<SimResolution> small value={settings.resolution} onChange={(r) => onChange({ resolution: r })} items={[{ key: 'low', label: 'Low' }, { key: 'medium', label: 'Medium' }, { key: 'high', label: 'High' }]} />
      <View style={{ marginTop: 12, gap: 8 }}>
        <Toggle on={settings.selfCollision} label="Self-collision" sub="Folds stack instead of passing through each other (about 2× the work)" onPress={() => onChange({ selfCollision: !settings.selfCollision })} />
        <Toggle on={!!settings.sewn} label="Sewn blouse" sub="Every blouse piece is real cloth, sewn together at its seams, so it wrinkles and moves. Turn on the Pin and Tack tools under the view." onPress={() => onChange({ sewn: !settings.sewn })} />
        <Toggle on={settings.petticoat} label="Petticoat / can-can" sub="The stiff net layer under a lehenga or saree that holds its shape" onPress={() => onChange({ petticoat: !settings.petticoat })} />
      </View>
      <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 8 }}>
        Changing the resolution or the petticoat rebuilds the cloth.
      </T>
    </View>
  );
}

function Toggle({ on, label, sub, onPress }: { on: boolean; label: string; sub: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={st.toggle} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={label}>
      <View style={{ flex: 1 }}>
        <T color={colors.onSurface} v="labelLg">{label}</T>
        <T v="bodySm" color={colors.onSurfaceVariant}>{sub}</T>
      </View>
      <View style={[st.track, on && { backgroundColor: colors.primary }]}>
        <View style={[st.knob, on && { transform: [{ translateX: 18 }] }]} />
      </View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: { width: 42, height: 24, borderRadius: 12, backgroundColor: colors.outline, padding: 3 },
  knob: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.surfaceLowest },
  box: { backgroundColor: colors.surfaceLowest, borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.ghost, marginTop: 16 },
  fab: { width: 92, padding: 6, borderRadius: radius.base, borderWidth: 1, borderColor: colors.ghost, backgroundColor: colors.surfaceLow, gap: 3 },
  fabOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  sw: { height: 30, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(0,0,0,0.08)' },
});
