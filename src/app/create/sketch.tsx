/** Sketch Your Outfit: draw on a ready outline (beginner) or from scratch (free draw), front and back. */
import React, { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BackHeader, Screen, T, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { GENZ } from '@/theme';
import { pickPhoto } from '@/services/photo';
import { COLOURS, World, WORLD_INFO } from '@/studio/ai/catalog';
import { OUTLINES, SketchPad, SketchPadHandle } from '@/studio/ai/SketchPad';
import { DesignSpec, understand } from '@/studio/ai/spec';
import { Stroke, useStudio } from '@/studio/ai/store';
import { Btn, card, Eyebrow, H, LOOKS, P, Pill } from '@/studio/ai/ui';

const TOOLS: { k: Stroke['tool']; icon: string; label: string }[] = [
  { k: 'pencil', icon: 'edit', label: 'Pencil' }, { k: 'brush', icon: 'brush', label: 'Brush' }, { k: 'eraser', icon: 'auto_fix_normal', label: 'Eraser' },
  { k: 'line', icon: 'horizontal_rule', label: 'Line' }, { k: 'rect', icon: 'crop_square', label: 'Box' }, { k: 'ellipse', icon: 'circle', label: 'Oval' },
];
const PAPER = '#FFFFFF';
const INK = ['#141414', '#5B2EFF', '#FF3D71', '#C8F53B', '#7A1B27', '#C9A24B', '#1F6B4A', '#1D3FA5', '#F4C2CF', '#BFC3C9', '#F0604A', '#A99BD6'];
const GARMENT_FOR: Record<string, string> = { dress: 'Mini dress', skirt: 'Skirt', blouse: 'Blouse', top: 'Top' };

export default function SketchScreen() {
  const p = useLocalSearchParams<{ w?: string }>();
  const world: World = p.w === 'classic' || p.w === 'genz' ? p.w : GENZ ? 'genz' : 'classic';
  const look = LOOKS[world];
  const create = useStudio((s) => s.create);
  const [mode, setMode] = useState<'beginner' | 'free'>('beginner');
  const [outline, setOutline] = useState('dress');
  const [side, setSide] = useState<'front' | 'back'>('front');
  const [strokes, setStrokes] = useState<{ front: Stroke[]; back: Stroke[] }>({ front: [], back: [] });
  const [tool, setTool] = useState<Stroke['tool']>('pencil');
  const [color, setColor] = useState(INK[0]);
  const [size, setSize] = useState<number | undefined>(undefined);
  const [zoom, setZoom] = useState(1);
  const [reference, setReference] = useState<string>();
  const [about, setAbout] = useState('');
  const [busy, setBusy] = useState(false);
  const pad = useRef<SketchPadHandle>(null);
  const backPad = useRef<SketchPadHandle>(null);

  const used = useMemo(() => {
    const cs = [...strokes.front, ...strokes.back].filter((s) => s.tool !== 'eraser').map((s) => s.color);
    const count = new Map<string, number>(); cs.forEach((c) => count.set(c, (count.get(c) ?? 0) + 1));
    return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  }, [strokes]);

  const nearest = (hex: string) => {
    const n = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const [r, g, b] = n(hex);
    return COLOURS.reduce((best, c) => { const [R, G, B] = n(c.hex); const dd = (R - r) ** 2 + (G - g) ** 2 + (B - b) ** 2; return dd < best[1] ? [c.name, dd] as [string, number] : best; }, ['black', Infinity] as [string, number])[0];
  };

  const convert = async () => {
    if (!strokes.front.length && !strokes.back.length) return toast('Draw something first');
    setBusy(true);
    try {
      const front = await pad.current!.toPng();
      let back: string | undefined;
      if (strokes.back.length && backPad.current) back = await backPad.current.toPng();
      const read = understand(about || `${GARMENT_FOR[outline] ?? 'outfit'}`, world).spec;
      const spec: DesignSpec = {
        ...read,
        garment: mode !== 'beginner' ? read.garment
          : outline !== 'dress' ? GARMENT_FOR[outline]
          : about && /dress|gown/i.test(read.garment ?? '') ? read.garment
          : world === 'genz' ? 'Mini dress' : 'Midi dress',
        colour: read.colour ?? (used[0] ? nearest(used[0]) : undefined),
        colour2: read.colour2 ?? (used[1] ? nearest(used[1]) : undefined),
        notes: `Follow my sketch exactly. ${about}`.trim().slice(0, 160),
      };
      const d = create(world, 'sketch', spec, {
        sketch: { front: strokes.front, back: strokes.back, outline: mode === 'beginner' ? outline : undefined, mode },
        reference: { uri: `data:image/png;base64,${front}`, keep: true, backUri: back ? `data:image/png;base64,${back}` : undefined },
        chat: [{ who: 'me', text: about ? `My sketch: ${about}` : 'My sketch', at: Date.now() }],
      });
      router.push({ pathname: '/create/design', params: { id: d.id, gen: '1' } });
    } catch (e) { toast((e as Error).message || 'Could not read the drawing'); } finally { setBusy(false); }
  };

  const ref = side === 'front' ? pad : backPad;
  return (
    <Screen bg={look.bg} header={<BackHeader title="Sketch your outfit" sub={WORLD_INFO[world].name} />}
      footer={<Btn look={look} title={busy ? 'Reading your drawing…' : 'Convert My Sketch into a Dress'} icon="checkroom" disabled={busy} onPress={convert} testID="sketch-convert" />}>
      <Eyebrow look={look}>Draw it your way</Eyebrow>
      <H look={look} style={{ marginTop: 4 }}>Sketch, then we make it real</H>

      <View style={st.row}>
        <Pill look={look} label="Beginner: draw on an outline" on={mode === 'beginner'} onPress={() => setMode('beginner')} />
        <Pill look={look} label="Free draw" on={mode === 'free'} onPress={() => setMode('free')} />
      </View>
      {mode === 'beginner' ? (
        <View style={st.row}>{Object.entries(OUTLINES).map(([k, o]) => <Pill key={k} look={look} label={o.name} on={outline === k} onPress={() => setOutline(k)} />)}</View>
      ) : null}

      <View style={[card(look), { marginTop: 12, padding: 8 }]}>
        <View style={[st.row, { marginTop: 0, justifyContent: 'space-between' }]}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {(['front', 'back'] as const).map((s) => <Pill key={s} look={look} label={s === 'front' ? 'Front' : 'Back'} on={side === s} onPress={() => setSide(s)} />)}
          </View>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            <Mini icon="undo" onPress={() => ref.current?.undo()} label="Undo" />
            <Mini icon="redo" onPress={() => ref.current?.redo()} label="Redo" />
            <Mini icon="zoom_out" onPress={() => setZoom((z) => Math.max(1, z - 0.5))} label="Zoom out" />
            <Mini icon="zoom_in" onPress={() => setZoom((z) => Math.min(3, z + 0.5))} label="Zoom in" />
            <Mini icon="delete_outline" onPress={() => ref.current?.clear()} label="Clear" />
          </View>
        </View>
        <View style={{ marginTop: 8, display: side === 'front' ? 'flex' : 'none' }}>
          <SketchPad ref={pad} hostId="pad-front" strokes={strokes.front} onChange={(s) => setStrokes((x) => ({ ...x, front: s }))} tool={tool} color={color} size={size} zoom={zoom} outline={mode === 'beginner' ? OUTLINES[outline].front : undefined} reference={reference} paper={PAPER} />
        </View>
        <View style={{ marginTop: 8, display: side === 'back' ? 'flex' : 'none' }}>
          <SketchPad ref={backPad} hostId="pad-back" strokes={strokes.back} onChange={(s) => setStrokes((x) => ({ ...x, back: s }))} tool={tool} color={color} size={size} zoom={zoom} outline={mode === 'beginner' ? OUTLINES[outline].back : undefined} reference={reference} paper={PAPER} />
        </View>
        <View style={[st.row, { justifyContent: 'center' }]}>
          {TOOLS.map((t) => (
            <Pressable key={t.k} onPress={() => setTool(t.k)} accessibilityLabel={t.label} style={[st.tool, { borderRadius: look.rSm, backgroundColor: tool === t.k ? look.ink : look.panel }]}>
              <Icon name={t.icon} size={18} color={tool === t.k ? look.bg : look.ink} />
              <T style={{ fontSize: 10, color: tool === t.k ? look.bg : look.ink }}>{t.label}</T>
            </Pressable>
          ))}
        </View>
        <View style={[st.row, { justifyContent: 'center' }]}>
          {INK.map((c) => (
            <Pressable key={c} onPress={() => { setColor(c); if (tool === 'eraser') setTool('pencil'); }} accessibilityLabel={`Colour ${c}`}
              style={[st.dot, { backgroundColor: c, borderColor: color === c ? look.accent : 'rgba(0,0,0,0.15)', borderWidth: color === c ? 3 : 1 }]} />
          ))}
        </View>
        <View style={[st.row, { justifyContent: 'center' }]}>
          {[['Fine', 2], ['Medium', 5], ['Thick', 10]].map(([n, v]) => <Pill key={n as string} look={look} label={n as string} on={size === v} onPress={() => setSize(size === v ? undefined : (v as number))} />)}
        </View>
      </View>

      <View style={[st.row, { marginTop: 12 }]}>
        <Btn look={look} small kind="soft" icon="photo_library" title={reference ? 'Change reference photo' : 'Add a reference photo'} onPress={async () => { try { const u = await pickPhoto(false); if (u) setReference(u); } catch (e) { toast((e as Error).message); } }} />
        {reference ? <Btn look={look} small kind="line" title="Remove reference" onPress={() => setReference(undefined)} /> : null}
      </View>
      <P look={look} style={{ fontSize: 12, marginTop: 4 }}>A reference sits under your drawing to trace over. Only your drawing is sent.</P>

      <View style={[card(look), { marginTop: 14 }]}>
        <T style={{ fontFamily: look.bodySemi, fontSize: 14, color: look.ink }}>Tell us about it (optional)</T>
        <P look={look} style={{ fontSize: 12 }}>Fabric, colours, the neckline or sleeves you mean. It helps the AI read your lines.</P>
        <TextInput value={about} onChangeText={setAbout} maxLength={240} multiline placeholder="e.g. black satin, sweetheart neckline, puff sleeves, layered skirt"
          placeholderTextColor={look.sub} style={[st.input, { color: look.ink, borderColor: look.line, borderRadius: look.rSm, fontFamily: look.body }]} />
      </View>
    </Screen>
  );
}

function Mini({ icon, onPress, label }: { icon: string; onPress: () => void; label: string }) {
  return <Pressable onPress={onPress} accessibilityLabel={label} style={st.mini}><Icon name={icon} size={20} /></Pressable>;
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10, alignItems: 'center' },
  tool: { width: 54, paddingVertical: 6, alignItems: 'center', gap: 2 },
  dot: { width: 26, height: 26, borderRadius: 13 },
  mini: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  input: { borderWidth: 1, minHeight: 64, padding: 10, marginTop: 8, textAlignVertical: 'top', fontSize: 14 },
});
