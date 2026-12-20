/** Build my dress: visual step-by-step builder. Every choice redraws the live sketch at once. */
import React, { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BackHeader, Screen, T } from '@/components/ui';
import { GENZ } from '@/theme';
import { BACKS, COLOURS, DETAILS, FABRICS, LENGTHS, NECKLINES, PRINTS, SILHOUETTES, SLEEVES, World, WORLD_INFO } from '@/studio/ai/catalog';
import { FlatPreview } from '@/studio/ai/FlatPreview';
import { DesignSpec, defaultSpec, describeSpec, garmentsFor, guard, recommendations } from '@/studio/ai/spec';
import { useDesign, useStudio } from '@/studio/ai/store';
import { Btn, card, Eyebrow, H, LOOKS, Look, P, Pill } from '@/studio/ai/ui';

type Key = 'garment' | 'neckline' | 'sleeves' | 'silhouette' | 'length' | 'fabric' | 'details' | 'colour' | 'print' | 'back';
const STEPS: { key: Key; label: string }[] = [
  { key: 'garment', label: 'Garment' }, { key: 'neckline', label: 'Neckline' }, { key: 'sleeves', label: 'Sleeves' }, { key: 'silhouette', label: 'Silhouette' },
  { key: 'length', label: 'Length' }, { key: 'fabric', label: 'Fabric' }, { key: 'details', label: 'Details' }, { key: 'colour', label: 'Colours' },
  { key: 'print', label: 'Print' }, { key: 'back', label: 'Back' },
];

/** A small drawn card for each option, so choices are seen, not read. */
function OptionCard({ look, label, spec, on, onPress, uid }: { look: Look; label: string; spec: DesignSpec; on: boolean; onPress: () => void; uid: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={label}
      style={[st.opt, { borderRadius: look.rSm, borderColor: on ? look.accent : look.line, backgroundColor: on ? look.panel : look.card, borderWidth: on ? 2 : 1 }]}>
      <View style={{ height: 86 }} pointerEvents="none"><FlatPreview spec={spec} uid={uid} /></View>
      <T style={{ fontFamily: on ? look.bodySemi : look.body, fontSize: 12, color: look.ink, textAlign: 'center', marginTop: 4 }} numberOfLines={2}>{label}</T>
    </Pressable>
  );
}

export default function Build() {
  const p = useLocalSearchParams<{ w?: string; a?: string; id?: string }>();
  const editing = useDesign(p.id);
  const world: World = editing?.world ?? (p.w === 'classic' || p.w === 'genz' ? p.w : GENZ ? 'genz' : 'classic');
  const look = LOOKS[world];
  const aest = recommendations(world).find((x) => x.id === p.a);
  const [spec, setSpec] = useState<DesignSpec>(() => {
    if (editing) return editing.spec;
    const base = defaultSpec(world);
    return aest ? { ...base, aesthetics: [aest.name], colour: aest.colours[0] !== 'your pick' ? aest.colours[0] : base.colour, fabric: aest.fabrics[0] ?? base.fabric, notes: aest.subs[0] } : base;
  });
  const [step, setStep] = useState<Key>('garment');
  const [side, setSide] = useState<'front' | 'back'>('front');
  const create = useStudio((s) => s.create);
  const saveSpec = useStudio((s) => s.setSpec);
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const set = (patch: Partial<DesignSpec>) => setSpec((s) => guard({ ...s, ...patch }));
  const toggleDetail = (d: string) => setSpec((s) => ({ ...s, details: (s.details ?? []).includes(d) ? (s.details ?? []).filter((x) => x !== d) : [...(s.details ?? []), d] }));

  const options = useMemo(() => {
    switch (step) {
      case 'garment': return garmentsFor(world).map((o) => ({ label: o.name, patch: { garment: o.name } as Partial<DesignSpec> }));
      case 'neckline': return NECKLINES.map((o) => ({ label: o.name, patch: { neckline: o.name } }));
      case 'sleeves': return SLEEVES.map((o) => ({ label: o.name, patch: { sleeves: o.name } }));
      case 'silhouette': return SILHOUETTES.map((o) => ({ label: o.name, patch: { silhouette: o.name } }));
      case 'length': return LENGTHS.map((o) => ({ label: o.name, patch: { length: o.name } }));
      case 'print': return PRINTS.filter((x) => x.name !== 'Custom uploaded print').map((o) => ({ label: o.name, patch: { print: o.name } }));
      case 'back': return BACKS.map((o) => ({ label: o.name, patch: { back: o.name } }));
      default: return [];
    }
  }, [step, world]);

  const finish = () => {
    if (editing) { saveSpec(editing.id, spec); router.back(); return; }
    const d = create(world, 'build', spec);
    router.push({ pathname: '/create/design', params: { id: d.id, gen: '1' } });
  };
  const idx = STEPS.findIndex((x) => x.key === step);

  const preview = (
    <View style={[card(look), { padding: 10 }, wide && Platform.OS === 'web' && ({ position: 'sticky', top: 10 } as unknown as object)]}>
      <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center' }}>
        {(['front', 'back'] as const).map((s) => <Pill key={s} look={look} label={s === 'front' ? 'Front' : 'Back'} on={side === s} onPress={() => setSide(s)} />)}
      </View>
      <View style={[st.prev, { backgroundColor: look.panel, borderRadius: look.rSm }, !wide && { aspectRatio: undefined, height: 230 }]}><FlatPreview spec={spec} side={side} uid="build-main" /></View>
      <P look={look} sub={false} style={{ fontSize: 13 }}>{describeSpec(spec)}.</P>
      <P look={look} style={{ fontSize: 11, marginTop: 4 }}>Live design sketch. The AI photo comes next.</P>
    </View>
  );

  return (
    <Screen bg={look.bg} header={<BackHeader title="Build my dress" sub={WORLD_INFO[world].name} />}
      footer={(
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn look={look} title="Back" kind="line" style={{ flex: 1 }} disabled={idx === 0} onPress={() => setStep(STEPS[Math.max(0, idx - 1)].key)} />
          {idx < STEPS.length - 1
            ? <Btn look={look} title={`Next: ${STEPS[idx + 1].label}`} style={{ flex: 1.6 }} onPress={() => setStep(STEPS[idx + 1].key)} testID="build-next" />
            : <Btn look={look} title={editing ? 'Save changes' : 'Finish design'} icon="check" style={{ flex: 1.6 }} onPress={finish} testID="build-finish" />}
        </View>
      )}>
      <Eyebrow look={look}>{aest ? aest.name : 'Step by step'}</Eyebrow>
      <H look={look} style={{ marginTop: 4 }}>Build your outfit</H>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginTop: 12, paddingBottom: 4 }}>
        {STEPS.map((s, i) => (
          <Pressable key={s.key} onPress={() => setStep(s.key)} style={[st.step, { borderRadius: look.r === 6 ? 3 : 999, backgroundColor: step === s.key ? look.ink : look.panel }]}>
            <T style={{ fontFamily: look.bodySemi, fontSize: 12, color: step === s.key ? look.bg : look.ink }}>{i + 1}. {s.label}</T>
          </Pressable>
        ))}
      </ScrollView>

      <View style={[{ marginTop: 12, gap: 14 }, wide && { flexDirection: 'row', alignItems: 'flex-start' }]}>
        <View style={wide ? { width: 340 } : null}>{preview}</View>
        <View style={{ flex: 1 }}>
          {options.length ? (
            <View style={st.grid}>
              {options.map((o, i) => (
                <OptionCard key={o.label} look={look} label={o.label} uid={`opt-${step}-${i}`} spec={guard({ ...spec, ...o.patch })}
                  on={Object.entries(o.patch).every(([k, v]) => (spec as unknown as Record<string, unknown>)[k] === v)} onPress={() => { set(o.patch); if (step === 'back') setSide('back'); }} />
              ))}
            </View>
          ) : null}

          {step === 'fabric' ? (
            <View style={{ gap: 8 }}>
              {FABRICS.map((f) => (
                <Pressable key={f.id} onPress={() => set({ fabric: f.name })} style={[st.fab, { borderRadius: look.rSm, borderColor: spec.fabric === f.name ? look.accent : look.line, backgroundColor: spec.fabric === f.name ? look.panel : look.card }]}>
                  <View style={{ flex: 1 }}>
                    <T style={{ fontFamily: look.bodySemi, fontSize: 14, color: look.ink }}>{f.name}</T>
                    <P look={look} style={{ fontSize: 12 }}>{f.texture}. {f.look}. Good for {f.suits.join(', ').toLowerCase()}.</P>
                  </View>
                </Pressable>
              ))}
              <Pressable onPress={() => router.push({ pathname: '/create/fabrics', params: { w: world } })}><T style={{ fontFamily: look.bodySemi, color: look.accent, marginTop: 4 }}>Open the fabric studio</T></Pressable>
            </View>
          ) : null}

          {step === 'details' ? (
            <View style={st.wrap}>
              {DETAILS.map((d) => <Pill key={d.id} look={look} label={d.name} on={(spec.details ?? []).includes(d.name)} onPress={() => toggleDetail(d.name)} />)}
            </View>
          ) : null}

          {step === 'colour' ? (
            <>
              <T style={[st.sub, { color: look.ink, fontFamily: look.bodySemi }]}>Main colour</T>
              <View style={st.wrap}>{COLOURS.map((c) => <Pill key={c.name} look={look} label={c.name} swatch={c.hex} on={spec.colour === c.name} onPress={() => set({ colour: c.name })} />)}</View>
              <T style={[st.sub, { color: look.ink, fontFamily: look.bodySemi }]}>Accent and trims</T>
              <View style={st.wrap}>
                <Pill look={look} label="None" on={!spec.colour2} onPress={() => set({ colour2: undefined })} />
                {COLOURS.map((c) => <Pill key={c.name} look={look} label={c.name} swatch={c.hex} on={spec.colour2 === c.name} onPress={() => set({ colour2: c.name })} />)}
              </View>
            </>
          ) : null}
          {step === 'garment' && world === 'genz' ? <P look={look} style={{ fontSize: 12, marginTop: 10 }}>Traditional pieces live in Classic Fashion. Want a fusion? Say so in Describe my dress.</P> : null}
        </View>
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  step: { paddingHorizontal: 12, paddingVertical: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  opt: { width: 104, padding: 6 },
  prev: { aspectRatio: 0.75, marginVertical: 8, overflow: 'hidden' },
  fab: { borderWidth: 1.2, padding: 12, flexDirection: 'row' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  sub: { fontSize: 13, marginTop: 12, marginBottom: 4 },
});
