import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, radius, shadow } from '@/theme';
import { contentWidth } from '@/components/ui';
import { BackHeader, Button, Check, Chip, LabeledSlider, Notice, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { HERITAGE, HERITAGE_CATEGORIES, HeritageCategory, HeritageItem } from '@/data/heritage';
import { useApp } from '@/store/useApp';
import { TECHNIQUES, Technique, ZONES, Zone, motifCostEstimate, motifCount } from '@/studio/motifs';
import { Tile, fitBox, tileDims } from '@/studio/tiles';
import { pickUploadTile, tileFromHeritage } from '@/studio/tilePicker';
import { rupee } from '@/config/pricing';

const COLS = 3;
const GAP = 8;

/** What the user is about to place on the dress: a heritage image or their own upload. */
interface Candidate { title: string; credit: string; link?: string; tile: Tile; upload: boolean; category?: HeritageCategory }

/** Browse real Indian borders / patterns (public-domain museum images) or upload your own, then place them on the dress. */
export default function HeritageLibrary() {
  const { upload } = useLocalSearchParams<{ upload?: string }>();
  const { width } = useWindowDimensions();
  const d = useApp((s) => s.activeDesign());
  const addMotif = useApp((s) => s.addMotif);
  const [cat, setCat] = useState<HeritageCategory | 'all'>('all');
  const [cand, setCand] = useState<Candidate | null>(null);
  const [busy, setBusy] = useState(false);
  const [own, setOwn] = useState(false);
  const [zone, setZone] = useState<Zone>('skirt-border');
  const [tech, setTech] = useState<Technique>('print');
  const [size, setSize] = useState(6); // picture height in cm (a border's thickness)
  const [spacing, setSpacing] = useState(0); // user's wish; never less than the picture's width

  const items = useMemo(() => (cat === 'all' ? HERITAGE : HERITAGE.filter((h) => h.category === cat)), [cat]);
  const cell = (contentWidth(width) - 32 - GAP * (COLS - 1)) / COLS;
  const zones = ZONES.filter((z) => !(d.type === 'blouse' && z.zone.startsWith('skirt')));

  const choose = (c: Candidate, defaults: { size: number; zone: Zone }) => {
    setCand(c);
    setOwn(false);
    setSize(defaults.size);
    setSpacing(0);
    setZone(zones.some((z) => z.zone === defaults.zone) ? defaults.zone : zones[0].zone);
  };

  const pickHeritage = async (h: HeritageItem) => {
    if (busy) return;
    setBusy(true);
    try {
      const tile = await tileFromHeritage(h);
      const border = h.category === 'borders';
      choose({ title: h.title || 'Heritage design', credit: `${h.source} · ${h.license}`, link: h.pageUrl, tile, upload: false, category: h.category }, { size: border ? 6 : 5, zone: border ? 'skirt-border' : 'skirt-allover' });
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not open this design');
    } finally {
      setBusy(false);
    }
  };

  const pickOwn = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const tile = await pickUploadTile();
      if (tile) choose({ title: tile.name, credit: 'Your own design', tile, upload: true }, { size: tile.w / tile.h > 3 ? 6 : 5, zone: tile.w / tile.h > 3 ? 'skirt-border' : 'skirt-allover' });
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not open this image');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (upload === '1') pickOwn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const widthCm = cand ? tileDims(cand.tile, size).w : size;
  const minRepeat = Math.max(2, Math.ceil(Math.max(widthCm, size)));
  const spacingCm = Math.max(spacing, minRepeat);
  const draft = cand ? { uid: 'draft', shape: 'image' as const, zone, technique: tech, sizeCm: size, spacingCm, color: '#FFFFFF', tile: cand.tile } : null;
  const count = draft ? motifCount(d, draft) : 0;
  const cost = draft ? motifCostEstimate(d, draft) : 0;
  const box = cand ? fitBox(cand.tile, 120) : { w: 120, h: 120 };
  const blocked = !!cand?.upload && !own;

  const add = () => {
    if (!cand || !draft) return;
    if (blocked) return toast('Please confirm you have the right to use this design');
    if (count > 3000) return toast('Too many pieces — increase "Repeat every"');
    if (count < 1) return toast('Nothing fits here — try a smaller size');
    if (!addMotif({ shape: 'image', zone, technique: tech, sizeCm: size, spacingCm, color: '#FFFFFF', tile: cand.tile })) {
      toast('Free plan: up to 3 motif layers — upgrade to add more');
      router.push('/wallet');
      return;
    }
    toast(`${cand.title.slice(0, 28)} added to your dress`);
    if (router.canGoBack()) router.back();
    else router.replace('/studio/motifs');
  };

  return (
    <Screen
      pad={false}
      header={<BackHeader title="Heritage Library" sub="Real Indian borders & patterns" right={<Tag label={`${HERITAGE.length} designs`} icon="layers" color={colors.primary} bg={colors.primarySoft} />} />}
    >
      <View style={{ paddingHorizontal: 16, paddingTop: 10 }}>
        <Button title="Upload your own design" icon="add_photo_alternate" kind="outline" onPress={pickOwn} loading={busy && !cand} />

        <Row gap={8} style={{ flexWrap: 'wrap', marginTop: 14 }}>
          <Chip label="All" active={cat === 'all'} onPress={() => setCat('all')} count={HERITAGE.length} />
          {HERITAGE_CATEGORIES.map((c) => (
            <Chip key={c.key} label={c.label} active={cat === c.key} onPress={() => setCat(c.key)} count={HERITAGE.filter((h) => h.category === c.key).length} />
          ))}
        </Row>

        {HERITAGE.length === 0 ? (
          <Notice
            style={{ marginTop: 16 }}
            tone="gold"
            icon="layers"
            title="Heritage images not downloaded yet"
            text="Run  python tools/fetch_cc0_motifs.py  inside the Dressmate project folder, then restart the app. Meanwhile you can upload your own design above."
          />
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP, marginTop: 14 }}>
            {items.map((h) => (
              <Pressable key={h.id} onPress={() => pickHeritage(h)} accessibilityRole="button" accessibilityLabel={h.title || 'Heritage design'} style={[{ width: cell, height: cell }, st.cell, shadow]}>
                <Image source={h.image} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
              </Pressable>
            ))}
          </View>
        )}

        {busy && cand === null ? <ActivityIndicator style={{ marginTop: 16 }} color={colors.primary} /> : null}

        {cand ? (
          <View style={[st.panel, shadow]}>
            <Row gap={12} style={{ alignItems: 'center' }}>
              <View style={st.thumbWrap}>
                <Image source={{ uri: `data:image/jpeg;base64,${cand.tile.jpg}` }} style={{ width: box.w, height: box.h }} resizeMode="stretch" />
              </View>
              <View style={{ flex: 1 }}>
                <T v="titleSm" numberOfLines={2}>{cand.title}</T>
                <T v="bodySm" color={colors.onSurfaceVariant}>{cand.credit}</T>
                {cand.link ? (
                  <Pressable onPress={() => Linking.openURL(cand.link!)} accessibilityRole="link">
                    <T v="labelMd" color={colors.primary} style={{ marginTop: 4 }}>View original at museum</T>
                  </Pressable>
                ) : null}
              </View>
            </Row>

            <T v="titleSm" style={{ marginTop: 16, marginBottom: 8 }}>Where on the dress</T>
            <Row gap={8} style={{ flexWrap: 'wrap' }}>
              {zones.map((z) => <Chip key={z.zone} label={z.name} active={zone === z.zone} onPress={() => setZone(z.zone)} />)}
            </Row>

            <T v="titleSm" style={{ marginTop: 16, marginBottom: 8 }}>Work type</T>
            <Row gap={8} style={{ flexWrap: 'wrap' }}>
              {TECHNIQUES.map((t) => <Chip key={t.t} label={t.name} active={tech === t.t} onPress={() => setTech(t.t)} />)}
            </Row>

            <View style={{ marginTop: 16 }}>
              <LabeledSlider label="Height (border thickness)" value={size} display={`${size.toFixed(1)} cm`} min={1} max={20} step={0.5} onChange={setSize} hint={`Picture is ${widthCm.toFixed(0)} cm wide at this height.`} />
              <LabeledSlider label="Repeat every" value={spacingCm} display={`${spacingCm} cm`} min={minRepeat} max={Math.max(40, minRepeat)} step={1} onChange={setSpacing} hint="Smallest value = one continuous border." />
            </View>

            {cand.upload ? (
              <View style={{ marginBottom: 12 }}>
                <Check checked={own} onPress={() => setOwn(!own)} label="I created this design, or I have permission to use it on dresses I sell." />
              </View>
            ) : null}

            <Row style={st.estimate}>
              <View style={{ flex: 1 }}>
                <Num v="titleSm">{count} pieces</Num>
                <T v="bodySm" color={colors.onSurfaceVariant}>≈ {rupee(cost)} handwork (estimate)</T>
              </View>
              <Button title="Add to dress" icon="add" onPress={add} disabled={blocked} />
            </Row>
          </View>
        ) : null}
        <View style={{ height: 24 }} />
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  cell: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surfaceLowest, borderWidth: 1, borderColor: colors.hairline },
  panel: { marginTop: 18, padding: 14, borderRadius: radius.lg, backgroundColor: colors.surfaceLowest },
  thumbWrap: { width: 132, height: 132, borderRadius: radius.md, backgroundColor: colors.surfaceLow, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 1, borderColor: colors.hairline },
  estimate: { alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.hairline },
});
