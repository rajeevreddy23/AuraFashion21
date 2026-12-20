/** Describe my dress: a plain-language description becomes a structured design the user can check and edit. */
import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BackHeader, Screen, T } from '@/components/ui';
import { GENZ } from '@/theme';
import { World, WORLD_INFO } from '@/studio/ai/catalog';
import { mergeSpec, serverUnderstand, useStudioStatus } from '@/studio/ai/engine';
import { FlatPreview } from '@/studio/ai/FlatPreview';
import { DesignSpec, describeSpec, recommendations, SPEC_FIELDS, understand } from '@/studio/ai/spec';
import { useStudio } from '@/studio/ai/store';
import { Btn, card, Eyebrow, H, LOOKS, P, Pill } from '@/studio/ai/ui';

export default function Describe() {
  const p = useLocalSearchParams<{ w?: string; text?: string; src?: string }>();
  const world: World = p.w === 'classic' || p.w === 'genz' ? p.w : GENZ ? 'genz' : 'classic';
  const look = LOOKS[world];
  const status = useStudioStatus();
  const create = useStudio((s) => s.create);
  const [text, setText] = useState(p.text ? String(p.text).slice(0, 600) : '');
  const [mix, setMix] = useState<string[]>([]);
  const [read, setRead] = useState<{ spec: DesignSpec; found: string[]; ai: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const full = () => `${mix.length ? mix.join(' + ') + ' inspired: ' : ''}${text.trim()}`;
  const go = async () => {
    if (text.trim().length < 4) return;
    setBusy(true);
    const local = understand(full(), world);
    let spec = { ...local.spec, aesthetics: [...new Set([...(mix.length ? mix : []), ...(local.spec.aesthetics ?? [])])] };
    if (!spec.aesthetics.length) delete (spec as Partial<DesignSpec>).aesthetics;
    let ai = false;
    if (status?.features.assistant) {
      const r = await serverUnderstand(full(), world);
      if (r?.spec) { spec = mergeSpec(spec, r.spec); ai = true; }
    }
    setRead({ spec, found: local.found, ai });
    setBusy(false);
  };
  const make = () => {
    if (!read) return;
    const d = create(world, p.src === 'trend' ? 'trend' : 'describe', read.spec, { chat: [{ who: 'me', text: full(), at: Date.now() }, { who: 'ai', text: `Got it: ${describeSpec(read.spec)}.`, at: Date.now() }] });
    router.replace({ pathname: '/create/design', params: { id: d.id, gen: '1' } });
  };

  return (
    <Screen bg={look.bg} header={<BackHeader title="Describe my dress" sub={WORLD_INFO[world].name} />}>
      <Eyebrow look={look}>Create your dream outfit</Eyebrow>
      <H look={look} style={{ marginTop: 4 }}>Tell me about the outfit</H>
      <P look={look} style={{ marginTop: 6 }}>Colours, shape, neckline, sleeves, fabric, little details, the back. Say it like you would to a friend.</P>

      <View style={[card(look), { marginTop: 14, padding: 0 }]}>
        <TextInput value={text} onChangeText={(t) => { setText(t); setRead(null); }} multiline maxLength={600} testID="describe-input"
          placeholder={WORLD_INFO[world].prompts[0]} placeholderTextColor={look.sub}
          style={[st.input, { color: look.ink, fontFamily: look.body }]} />
      </View>
      <P look={look} style={{ fontSize: 12, marginTop: 4 }}>{text.length}/600</P>

      <T style={{ fontFamily: look.bodySemi, fontSize: 13, color: look.ink, marginTop: 14 }}>{world === 'genz' ? 'Mix aesthetics (optional)' : 'Category (optional)'}</T>
      <View style={st.wrap}>
        {recommendations(world).map((a) => (
          <Pill key={a.id} look={look} label={a.name} on={mix.includes(a.name)} onPress={() => { setMix((m) => (m.includes(a.name) ? m.filter((x) => x !== a.name) : [...m, a.name].slice(-3))); setRead(null); }} />
        ))}
      </View>

      <T style={{ fontFamily: look.bodySemi, fontSize: 13, color: look.ink, marginTop: 16 }}>Need an idea?</T>
      <View style={{ gap: 8, marginTop: 8 }}>
        {WORLD_INFO[world].prompts.map((x) => (
          <Pressable key={x} onPress={() => { setText(x); setRead(null); }} style={[st.example, { borderColor: look.line, borderRadius: look.rSm }]}>
            <P look={look} sub={false} style={{ fontSize: 13 }}>“{x}”</P>
          </Pressable>
        ))}
      </View>

      {!read ? (
        <Btn look={look} title={busy ? 'Reading your idea…' : 'Understand my idea'} icon="psychology" style={{ marginTop: 18 }} disabled={busy || text.trim().length < 4} onPress={go} testID="describe-go" />
      ) : (
        <View style={[card(look), { marginTop: 18 }]}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={[st.prev, { backgroundColor: look.panel, borderRadius: look.rSm }]}><FlatPreview spec={read.spec} uid="describe-prev" /></View>
            <View style={{ flex: 1 }}>
              <Eyebrow look={look}>{read.ai ? 'What the AI understood' : 'What I understood'}</Eyebrow>
              <P look={look} sub={false} style={{ marginTop: 4 }}>{describeSpec(read.spec)}.</P>
              <View style={{ marginTop: 8, gap: 3 }}>
                {SPEC_FIELDS.filter((f) => read.spec[f.key] && (!Array.isArray(read.spec[f.key]) || (read.spec[f.key] as string[]).length)).map((f) => (
                  <T key={f.key} style={{ fontSize: 12, color: look.sub, fontFamily: look.body }}>
                    <T style={{ fontSize: 12, color: look.ink, fontFamily: look.bodySemi }}>{f.label}: </T>{Array.isArray(read.spec[f.key]) ? (read.spec[f.key] as string[]).join(', ') : String(read.spec[f.key])}
                  </T>
                ))}
              </View>
            </View>
          </View>
          <P look={look} style={{ fontSize: 12, marginTop: 10 }}>Anything not mentioned is left to the designer. You can change every part on the next screen.</P>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            <Btn look={look} title="Edit text" kind="line" style={{ flex: 1 }} onPress={() => setRead(null)} />
            <Btn look={look} title="Create design" icon="arrow_forward" style={{ flex: 1.4 }} onPress={make} testID="describe-create" />
          </View>
        </View>
      )}
    </Screen>
  );
}

const st = StyleSheet.create({
  input: { minHeight: 130, padding: 14, fontSize: 16, lineHeight: 22, textAlignVertical: 'top' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  example: { borderWidth: 1, padding: 10 },
  prev: { width: 120, aspectRatio: 0.75, overflow: 'hidden' },
});
