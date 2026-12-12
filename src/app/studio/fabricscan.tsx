import React, { useState } from 'react';
import { Image, StyleSheet, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Chip, Row, Screen, T, Tag, toast, Check } from '@/components/ui';
import { useApp } from '@/store/useApp';
import type { FabricSlot } from '@/studio/model';
import { analyzeJpeg, fabricFromScan, SwatchAnalysis, WEIGHT_CLASSES, WeightClass } from '@/studio/fabricScan';
import { jpegBytes } from '@/studio/tilePicker';
import { buildTileFromJpeg } from '@/studio/tiles';
import { decode } from 'jpeg-js';
import { surfaceFromSwatch } from '@/studio/photoAI';

const SLOT_NAME: Record<FabricSlot, string> = { skirt: 'Skirt', blouse: 'Blouse', dupatta: 'Dupatta', lining: 'Lining' };

/** Fabric Scan — photo of a real swatch → studio fabric (colour, sheen, texture depth, print as a repeat tile). */
export default function FabricScan() {
  const d = useApp((s) => s.activeDesign());
  const update = useApp((s) => s.updateDesign);
  const [uri, setUri] = useState<string | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [a, setA] = useState<SwatchAnalysis | null>(null);
  const [weight, setWeight] = useState<WeightClass>('medium');
  const [name, setName] = useState('');
  const [slot, setSlot] = useState<FabricSlot>('skirt');
  const [asPrint, setAsPrint] = useState(true);
  const [repeatCm, setRepeatCm] = useState(8);
  const [busy, setBusy] = useState(false);
  const [relief, setRelief] = useState<{ height: string; detail: number } | null>(null);
  const [useRelief, setUseRelief] = useState(true);
  const [swatchCm, setSwatchCm] = useState(10);

  const pick = async (camera: boolean) => {
    try {
      if (camera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) return toast('Camera permission needed');
      }
      const fn = camera ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
      const r = await fn({ mediaTypes: ['images'], quality: 0.9, allowsEditing: true, aspect: [1, 1], exif: false });
      if (r.canceled || !r.assets[0]) return;
      setBusy(true);
      const b = await jpegBytes(r.assets[0].uri);
      const res = analyzeJpeg(b);
      try {
        const dec = decode(b, { useTArray: true, formatAsRGBA: true, maxResolutionInMP: 40 });
        setRelief(surfaceFromSwatch({ w: dec.width, h: dec.height, data: dec.data }));
      } catch {
        setRelief(null);
      }
      setUri(r.assets[0].uri);
      setBytes(b);
      setA(res);
      setAsPrint(res.printed);
      setName((r.assets[0].fileName ?? 'Scanned fabric').replace(/\.[a-z0-9]+$/i, '').slice(0, 40));
    } catch {
      toast('Could not read this photo — try a JPG or PNG');
    } finally {
      setBusy(false);
    }
  };

  const apply = () => {
    if (!a) return;
    const base = fabricFromScan(a, weight, name);
    const f = relief && useRelief ? { ...base, scanHeight: relief.height, scanTileCm: swatchCm } : base;
    update((x) => {
      x.customFabrics = [f, ...(x.customFabrics ?? []).filter((c) => c.sku !== f.sku)].slice(0, 20);
      x.fabrics[slot] = { ...f };
      if (asPrint && bytes && slot !== 'lining') {
        // the swatch itself becomes an all-over repeat on the part, so the print shows in 2D and 3D
        const tile = buildTileFromJpeg(bytes, f.name);
        const zone = slot === 'skirt' ? 'skirt-allover' : slot === 'dupatta' ? 'dupatta-allover' : 'blouse-front';
        x.motifs = [...x.motifs.filter((m) => !(m.zone === zone && m.tile?.name === f.name)), { uid: `scan-${Date.now().toString(36)}`, shape: 'image', zone, technique: 'print', sizeCm: repeatCm, spacingCm: repeatCm, color: a.color, tile }];
      }
    });
    toast(`${f.name} applied to the ${SLOT_NAME[slot].toLowerCase()}`);
  };

  return (
    <Screen header={<BackHeader title="Fabric Scan" sub="Photo of a swatch → studio fabric" />}>
      <View style={st.drop}>
        {uri ? <Image source={{ uri }} style={st.img} resizeMode="cover" /> : <T v="bodyMd" color={colors.onSurfaceVariant} style={{ textAlign: 'center' }}>Photograph the fabric flat, in daylight, filling the frame. A 10 × 10 cm area works best.</T>}
      </View>
      <Row gap={8} style={{ marginTop: 12 }}>
        <Button title="Take photo" icon="photo_camera" style={{ flex: 1 }} loading={busy} onPress={() => pick(true)} />
        <Button title="From gallery" icon="photo_library" kind="outline" style={{ flex: 1 }} onPress={() => pick(false)} />
      </Row>

      {a ? (
        <View style={{ gap: 12, marginTop: 16 }}>
          <T v="eyebrow" color={colors.onSurfaceVariant}>What the scan found</T>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {a.palette.map((c) => <View key={c} style={[st.sw, { backgroundColor: c }]} />)}
          </Row>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            <Tag label={`Ground ${a.color}`} />
            <Tag label={`Gloss ${Math.round((1 - a.roughness) * 100)}%`} />
            <Tag label={`Metallic ${Math.round(a.metallic * 100)}%`} />
            <Tag label={`Texture ${Math.round(a.normalDepth * 100)}%`} />
            <Tag label={a.printed ? 'Print / woven pattern' : 'Solid'} />
          </Row>
          <TextInput value={name} onChangeText={setName} placeholder="Fabric name" style={st.input} maxLength={40} />
          <T v="eyebrow" color={colors.onSurfaceVariant}>How heavy is it? (a photo cannot weigh fabric)</T>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {WEIGHT_CLASSES.map((w) => <Chip key={w.id} label={`${w.label} · ${w.like}`} active={weight === w.id} onPress={() => setWeight(w.id)} />)}
          </Row>
          <T v="eyebrow" color={colors.onSurfaceVariant}>Use it on</T>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {(Object.keys(SLOT_NAME) as FabricSlot[]).map((k) => <Chip key={k} label={SLOT_NAME[k]} active={slot === k} onPress={() => setSlot(k)} />)}
          </Row>
          <Check checked={asPrint} onPress={() => setAsPrint(!asPrint)} label="Repeat the photo as the fabric print" />
          {asPrint ? (
            <Row gap={6} style={{ flexWrap: 'wrap' }}>
              {[4, 8, 12, 20, 30].map((c) => <Chip key={c} label={`${c} cm repeat`} active={repeatCm === c} onPress={() => setRepeatCm(c)} />)}
            </Row>
          ) : null}
          {relief ? (
            <View style={{ gap: 8 }}>
              <Check checked={useRelief} onPress={() => setUseRelief(!useRelief)} label={`Use the scanned weave relief in 3D (detail ${relief.detail}%)`} />
              {useRelief ? (
                <>
                  <T v="bodySm" color={colors.onSurfaceVariant}>How wide is the area in the photo? This sets the thread size on the garment.</T>
                  <Row gap={6} style={{ flexWrap: 'wrap' }}>
                    {[2, 5, 10, 15, 25].map((c) => <Chip key={c} label={`${c} cm`} active={swatchCm === c} onPress={() => setSwatchCm(c)} />)}
                  </Row>
                </>
              ) : null}
            </View>
          ) : null}
          <Button title="Apply fabric" kind="gold" iconRight="arrow_forward" onPress={apply} />
          <T v="bodySm" color={colors.onSurfaceVariant}>The relief map is made on your phone from the photo's light and shade, made seamless, and replaces the preset weave on the 3D garment.</T>
        </View>
      ) : null}

      {(d.customFabrics ?? []).length ? (
        <View style={{ marginTop: 20, gap: 8 }}>
          <T v="eyebrow" color={colors.onSurfaceVariant}>Your scanned fabrics</T>
          {(d.customFabrics ?? []).map((f) => (
            <Row key={f.sku} gap={10} style={st.row}>
              <View style={[st.sw, { backgroundColor: f.color }]} />
              <View style={{ flex: 1 }}><T v="titleSm">{f.name}</T><T v="bodySm" color={colors.onSurfaceVariant}>{f.sku} · {f.gsm} gsm</T></View>
              <Button title={`Use on ${SLOT_NAME[slot]}`} small kind="outline" onPress={() => update((x) => { x.fabrics[slot] = { ...f }; })} />
            </Row>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

const st = StyleSheet.create({
  drop: { marginTop: 8, height: 240, borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.outline, alignItems: 'center', justifyContent: 'center', padding: 20, overflow: 'hidden', backgroundColor: colors.surfaceLow },
  img: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  sw: { width: 34, height: 34, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(0,0,0,0.12)' },
  input: { borderWidth: 1, borderColor: colors.inputBorder, borderRadius: radius.base, paddingHorizontal: 12, paddingVertical: 10, color: colors.onSurface },
  row: { padding: 10, borderRadius: radius.lg, backgroundColor: colors.surfaceLow, alignItems: 'center' },
});
