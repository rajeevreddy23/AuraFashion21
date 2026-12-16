import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, radius } from '@/theme';
import { BackHeader, Button, Row, Screen, T, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useApp } from '@/store/useApp';
import { FlatSketch } from '@/studio/FlatSketch';
import type { Design } from '@/studio/model';
import { assistantSpec } from '@/services/integrations';
import { applySpec, COLOURS, type DesignSpec } from '@/studio/designAssistant';

const uid = () => Math.random().toString(36).slice(2, 10);

const STARTERS = [
  'Maroon bridal lehenga in silk with zari work',
  'Light pastel saree for a daytime haldi',
  'Simple party gown in navy with full sleeves',
  'Blouse for a Kanjivaram saree, sweetheart neck',
];

type Idea = { spec: DesignSpec; preview: Design; label: string };
type Msg = { id: string; from: 'you' | 'ai'; text: string; ideas?: Idea[] };

/** words for one recommendation, built only from the checked spec fields */
function describe(s: DesignSpec) {
  const work = s.work.value === 'none' ? 'no embroidery' : `${s.work.value} work with ${s.motif.value} motifs`;
  return `A ${s.colour.value.name.toLowerCase()} ${s.type.value} for ${s.occasion.value.toLowerCase()}, in ${s.fabric.value}, `
    + `${s.silhouette.value} shape, ${s.sleeve.value} sleeves, ${s.neckline.value} neck and ${work}, with ${s.accent.value.name.toLowerCase()} accents.`;
}

function previewOf(base: Design, s: DesignSpec): Design {
  const d = JSON.parse(JSON.stringify(base)) as Design;
  applySpec(d, s, uid);
  return d;
}

/** two more colour-ways of the same idea, so the user can compare at a glance */
function variants(s: DesignSpec): DesignSpec[] {
  const at = Math.max(0, COLOURS.findIndex((c) => c.hex === s.colour.value.hex));
  return [5, 9].map((step) => {
    const c = COLOURS[(at + step) % COLOURS.length];
    return { ...s, colour: { value: { name: c.name, hex: c.hex }, from: 'Assistant' } };
  });
}

/** Ask Dressmate: a simple chat that turns what you want into design ideas you can see and open in the studio. */
export default function Assistant() {
  const base = useApp((s) => s.activeDesign());
  const createDesign = useApp((s) => s.createDesign);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([
    { id: 'hi', from: 'ai', text: 'Tell me the occasion, colour or style you have in mind, and I’ll sketch three ideas you can open in the studio.' },
  ]);

  const ask = async (q: string) => {
    const query = q.trim();
    if (query.length < 3 || busy) return;
    setText('');
    setBusy(true);
    setMsgs((m) => [...m, { id: uid(), from: 'you', text: query }]);
    try {
      const r = await assistantSpec(query);
      const specs = [r.spec, ...variants(r.spec)];
      const ideas = specs.map((s, i) => ({ spec: s, preview: previewOf(base, s), label: i === 0 ? 'Best match' : s.colour.value.name }));
      const reply = [describe(r.spec), r.notes].filter(Boolean).join(' ');
      setMsgs((m) => [...m, { id: uid(), from: 'ai', text: reply, ideas }]);
    } catch {
      setMsgs((m) => [...m, { id: uid(), from: 'ai', text: 'I couldn’t read that just now. Try naming the garment, colour and occasion.' }]);
    } finally {
      setBusy(false);
    }
  };

  const open = (idea: Idea) => {
    const id = createDesign(idea.spec.type.value, idea.preview.name, (d) => applySpec(d, idea.spec, uid));
    if (!id) { toast('Your plan’s design limit is reached. Delete a design or upgrade to add more.'); return; }
    toast('Opened in the studio');
    router.push(idea.spec.type.value === 'saree' || idea.spec.type.value === 'blouse' ? '/studio/pattern' : '/studio/drape');
  };

  return (
    <Screen header={<BackHeader title="Ask Dressmate" sub="Design ideas from your words" />} siteFooter={false}>
      <View style={{ gap: 12, paddingVertical: 12 }}>
        {msgs.map((m) => (
          <View key={m.id} style={[st.bubble, m.from === 'you' ? st.you : st.ai]}>
            {m.from === 'ai' ? <Row gap={6} style={{ marginBottom: 4 }}><Icon name="auto_awesome" size={16} color={colors.secondary} /><T v="labelSm" color={colors.outline}>DRESSMATE</T></Row> : null}
            <T v="bodyMd" color={m.from === 'you' ? '#fff' : colors.onSurface}>{m.text}</T>
            {m.ideas ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, marginTop: 12 }}>
                {m.ideas.map((idea, i) => (
                  <View key={i} style={st.card}>
                    <View style={st.sketch}><FlatSketch d={idea.preview} width={120} height={180} /></View>
                    <T v="labelLg" numberOfLines={1} style={{ marginTop: 8 }}>{idea.label}</T>
                    <Row gap={6} style={{ marginTop: 4 }}>
                      <View style={[st.dot, { backgroundColor: idea.spec.colour.value.hex }]} />
                      <View style={[st.dot, { backgroundColor: idea.spec.accent.value.hex }]} />
                      <T v="bodySm" color={colors.onSurfaceVariant} numberOfLines={1} style={{ flex: 1 }}>{idea.spec.fabric.value}</T>
                    </Row>
                    <Button small kind="outline" icon="edit" title="Open" style={{ marginTop: 8 }} onPress={() => open(idea)} />
                  </View>
                ))}
              </ScrollView>
            ) : null}
          </View>
        ))}
        {busy ? <T v="bodySm" color={colors.outline}>Sketching ideas…</T> : null}
      </View>

      {msgs.length < 2 ? (
        <View style={{ gap: 8, marginBottom: 10 }}>
          <T v="eyebrow" color={colors.outline}>Try asking</T>
          {STARTERS.map((s) => (
            <Pressable key={s} onPress={() => ask(s)} style={st.starter} accessibilityRole="button">
              <T v="bodyMd">{s}</T>
            </Pressable>
          ))}
        </View>
      ) : null}

      <Row gap={8} style={st.inputRow}>
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={() => ask(text)}
          placeholder="Describe the outfit you want"
          placeholderTextColor={colors.outline}
          style={st.input}
          maxLength={600}
          accessibilityLabel="Describe the outfit you want"
          returnKeyType="send"
        />
        <Button title="Ask" icon="send" loading={busy} onPress={() => ask(text)} />
      </Row>
      <T v="bodySm" color={colors.outline} style={{ marginTop: 8 }}>Ideas are suggestions to start from. Every choice can be changed in the studio.</T>
    </Screen>
  );
}

const st = StyleSheet.create({
  bubble: { padding: 14, borderRadius: radius.lg, maxWidth: '100%' },
  you: { alignSelf: 'flex-end', backgroundColor: '#0A0A0A', maxWidth: '85%' },
  ai: { alignSelf: 'flex-start', backgroundColor: '#fff', borderWidth: 1, borderColor: colors.ghost },
  card: { width: 150, padding: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.ghost, backgroundColor: '#fff' },
  sketch: { alignItems: 'center', padding: 4, borderRadius: radius.md, backgroundColor: colors.surfaceLow },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: 'rgba(0,0,0,0.1)' },
  starter: { padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outlineVariant, backgroundColor: '#fff' },
  inputRow: { alignItems: 'center' },
  input: { flex: 1, minHeight: 46, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outlineVariant, backgroundColor: '#fff', fontSize: 15, color: colors.onSurface },
});
