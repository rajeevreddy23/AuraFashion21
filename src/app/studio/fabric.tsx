import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { colors, radius, shadow } from '@/theme';
import { Button, Chip, LabeledSlider, Num, Row, Screen, Slider, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import Viewport3D from '@/studio/Viewport3D';
import { useApp } from '@/store/useApp';
import { COLORWAYS, drapeCoefficient, Fabric, FABRIC_PRESETS } from '@/studio/model';
import { guard, PlanBanner, StudioNav, StudioTopBar } from '@/studio/StudioChrome';

type PartK = 'skirt' | 'blouse' | 'dupatta' | 'lining';
const PARTS: { k: PartK; l: string }[] = [
  { k: 'skirt', l: 'Skirt (Kali)' },
  { k: 'blouse', l: 'Blouse Choli' },
  { k: 'dupatta', l: 'Dupatta Veil' },
  { k: 'lining', l: 'Inner Lining' },
];
const EMB: { k: Fabric['embroidery']; l: string; s: string; i: string }[] = [
  { k: 'zardozi', l: 'Royal Zardozi', s: 'Heavy Wire', i: 'diamond' },
  { k: 'mukaish', l: 'Pota Mukaish', s: 'Dotted Silver', i: 'flare' },
  { k: 'cutdana', l: 'Cut-Dana Beads', s: 'Refractive', i: 'auto_awesome' },
  { k: 'none', l: 'Plain', s: 'No overlay', i: 'block' },
];

export default function FabricLab() {
  const d = useApp((s) => s.activeDesign());
  const update = useApp((s) => s.updateDesign);
  const [part, setPart] = useState<PartK>('skirt');
  const [light, setLight] = useState(54);
  const [testKey, setTestKey] = useState(0);
  const [testing, setTesting] = useState(false);
  const f = d.fabrics[part];
  const set = (patch: Partial<Fabric>, record = false) => update((x) => { Object.assign(x.fabrics[part], patch); }, record);

  return (
    <Screen
      pad={false}
      header={<StudioTopBar />}
      footer={
        <View style={{ gap: 8, marginHorizontal: -16 }}>
          <Row gap={10} style={{ paddingHorizontal: 16 }}>
            <Button
              title="Drop Test"
              icon="play_circle"
              kind="tonal"
              style={{ flex: 1 }}
              onPress={() => { setTestKey((k) => k + 1); setTesting(true); setTimeout(() => setTesting(false), 5000); }}
            />
            <Button title="Save" icon="save" style={{ flex: 1 }} onPress={() => guard('creator') && toast('Material saved to Studio Material Vault')} />
          </Row>
          <StudioNav />
        </View>
      }
    >
      <View style={{ paddingHorizontal: 16 }}>
        <Row gap={8} style={{ marginTop: 10 }}>
          <Icon name="texture" size={22} color={colors.primary} />
          <T v="headlineSm" style={{ flex: 1 }}>Material & Physics Lab</T>
          <Tag label="PBR Engine" color={colors.secondary} bg={colors.goldSoft} />
        </Row>
        <PlanBanner need="creator" feature="Fabric & physics lab" />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 16, paddingBottom: 4 }}>
        {PARTS.map((p) => <Chip key={p.k} label={p.l} active={part === p.k} icon={part === p.k ? 'check_circle' : undefined} onPress={() => setPart(p.k)} />)}
      </ScrollView>

      <View style={{ paddingHorizontal: 16 }}>
        <View style={[st.preview, shadow]}>
          <Row style={{ justifyContent: 'space-between', padding: 12 }}>
            <View style={{ flex: 1 }}>
              <T v="labelMd" color={colors.secondary}>HERITAGE WEAVE • SKU: {f.sku}</T>
              <T v="titleLg">{f.name}</T>
            </View>
          </Row>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 12, paddingBottom: 10 }}>
            {FABRIC_PRESETS.map((p) => (
              <Chip key={p.sku} label={p.name.split(' ').slice(-2).join(' ')} active={f.sku === p.sku} onPress={() => update((x) => { x.fabrics[part] = { ...p, color: x.fabrics[part].color }; })} />
            ))}
          </ScrollView>
          <View style={{ height: 300 }}>
            <Viewport3D style={{ flex: 1 }} design={d} motion={testing ? 'twirl' : 'drape'} playing view="front" restartKey={testKey} background={`hsl(40, 15%, ${80 + (light - 54) / 6}%)`} />
            <View style={st.lightCtl}>
              <Icon name="wb_sunny" size={16} color={colors.secondary} />
              <T v="labelMd">Keylight {light}°</T>
              <View style={{ width: 90 }}><Slider value={light} min={0} max={90} onChange={setLight} /></View>
            </View>
            <Tag label="Anisotropic Silk BRDF" color="#fff" bg="rgba(0,0,0,0.55)" style={{ position: 'absolute', right: 10, top: 10 }} />
          </View>
          <Row style={{ justifyContent: 'space-around', padding: 10 }}>
            <Row gap={4}><Icon name="wb_iridescent" size={16} color={colors.secondary} /><T v="labelMd">Silk Sheen</T></Row>
            <Num v="labelMd">Thickness: {f.thickness} mm</Num>
            <Num v="labelMd">Basis: {f.gsm} GSM</Num>
          </Row>
        </View>

        <View style={st.box}>
          <Row gap={8} style={{ marginBottom: 6 }}>
            <Icon name="model_training" size={20} color={colors.primary} />
            <T v="titleLg" style={{ flex: 1 }}>Simulation & Physics</T>
            <Tag label={f.gsm > 200 ? 'Heavy Bridal Preset' : 'Light Drape Preset'} color={colors.primary} bg={colors.primarySoft} />
          </Row>
          <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginBottom: 12 }}>Values control the live cloth solver: stiffness, stretch and weight change how the 3D garment falls.</T>
          <LabeledSlider label="Particle Distance" value={f.particleDistance} display={`${f.particleDistance.toFixed(1)} mm`} min={2} max={20} step={0.5} minLabel="2.0 mm (Render)" maxLabel="20.0 mm (Draft)" onChange={(v) => set({ particleDistance: v })} />
          <Row gap={12}>
            <View style={{ flex: 1 }}><LabeledSlider label="Warp Stretch" value={f.warpStretch} display={`${f.warpStretch}%`} min={0} max={30} onChange={(v) => set({ warpStretch: v })} /></View>
            <View style={{ flex: 1 }}><LabeledSlider label="Weft Stretch" value={f.weftStretch} display={`${f.weftStretch}%`} min={0} max={30} onChange={(v) => set({ weftStretch: v })} /></View>
          </Row>
          <LabeledSlider label="Bending Stiffness" value={f.bending} display={`${f.bending}%`} min={0} max={100} hint="Higher keeps a structured bell silhouette without sharp creases" onChange={(v) => set({ bending: v })} />
          <Row gap={12}>
            <View style={{ flex: 1 }}><LabeledSlider label="Shear Modulus" value={f.shear} display={`${f.shear}%`} min={0} max={100} onChange={(v) => set({ shear: v })} /></View>
            <View style={{ flex: 1 }}><LabeledSlider label="Friction" value={f.friction} display={`${f.friction.toFixed(2)} μ`} min={0} max={1} step={0.01} onChange={(v) => set({ friction: v })} /></View>
          </Row>
          <LabeledSlider label="Fabric Weight" value={f.gsm} display={`${f.gsm} GSM`} min={30} max={450} step={5} onChange={(v) => set({ gsm: v, thickness: Math.round((v / 350) * 10) / 10 })} />
          <View style={st.coef}>
            <Icon name="waves" size={22} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <T v="titleSm">Drape Coefficient</T>
              <T v="bodySm" color={colors.onSurfaceVariant}>Optimised for {d.pattern.kaliCount}-kali flare</T>
            </View>
            <Num v="headlineMd" color={colors.primary}>{drapeCoefficient(f)}</Num>
          </View>
        </View>

        <View style={st.box}>
          <Row gap={8} style={{ marginBottom: 10 }}>
            <Icon name="palette" size={20} color={colors.secondary} />
            <T v="titleLg" style={{ flex: 1 }}>Colorway & Zari Finishes</T>
            <T v="labelMd" color={colors.onSurfaceVariant}>{COLORWAYS.length} swatches</T>
          </Row>
          <Row gap={10} style={{ flexWrap: 'wrap' }}>
            {COLORWAYS.map((c) => (
              <Pressable key={c.hex} onPress={() => set({ color: c.hex }, true)} style={{ alignItems: 'center', gap: 4 }}>
                <View style={[st.color, { backgroundColor: c.hex }, f.color === c.hex && { borderColor: colors.primary, borderWidth: 3 }]}>
                  {f.color === c.hex ? <Icon name="check" size={16} color="#fff" /> : null}
                </View>
                <T v="labelSm">{c.name}</T>
              </Pressable>
            ))}
          </Row>
          <Row gap={10} style={{ marginTop: 14 }}>
            {[
              { l: 'Roughness', k: 'roughness' as const, max: 1 },
              { l: 'Metallic Zari', k: 'metallic' as const, max: 1 },
            ].map((x) => (
              <View key={x.k} style={{ flex: 1 }}>
                <LabeledSlider label={x.l} value={f[x.k]} display={f[x.k].toFixed(2)} min={0} max={x.max} step={0.01} onChange={(v) => set({ [x.k]: v })} />
              </View>
            ))}
          </Row>
          <Row gap={10}>
            <View style={{ flex: 1 }}><LabeledSlider label="Normal Depth" value={f.normalDepth} display={f.normalDepth.toFixed(2)} min={0} max={1} step={0.01} onChange={(v) => set({ normalDepth: v })} /></View>
            <View style={{ flex: 1 }}><LabeledSlider label="Cloth Opacity" value={f.opacity} display={`${f.opacity}%`} min={20} max={100} onChange={(v) => set({ opacity: v })} /></View>
          </Row>
        </View>

        <View style={[st.box, { marginBottom: 16 }]}>
          <T v="titleLg" style={{ marginBottom: 10 }}>Embroidery & Embellishment Overlay</T>
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {EMB.map((e) => (
              <Pressable key={e.k} onPress={() => set({ embroidery: e.k, embellishDensity: e.k === 'none' ? 0 : Math.max(30, f.embellishDensity) }, true)} style={[st.emb, f.embroidery === e.k && { borderColor: colors.primary, borderWidth: 1.5, backgroundColor: colors.primarySoft }]}>
                <Icon name={e.i} size={20} color={colors.secondary} />
                <T v="labelLg">{e.l}</T>
                <T v="labelSm" color={colors.onSurfaceVariant}>{e.s}</T>
              </Pressable>
            ))}
          </Row>
          <Row gap={6} style={{ marginTop: 12 }}>
            <Icon name="sync" size={14} color={colors.primary} />
            <T v="labelMd" color={colors.primary}>Synced live with 2D Pattern Draft and 3D Avatar Stage</T>
          </Row>
        </View>
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  preview: { marginTop: 12, backgroundColor: '#fff', borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.ghost },
  lightCtl: { position: 'absolute', left: 10, bottom: 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: radius.base, paddingLeft: 10, paddingRight: 8, height: 40 },
  box: { marginTop: 14, backgroundColor: '#fff', borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.ghost },
  coef: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.primarySoft, borderRadius: radius.md, padding: 12 },
  color: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' },
  emb: { width: '48%', flexGrow: 1, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.ghost, gap: 2 },
});
