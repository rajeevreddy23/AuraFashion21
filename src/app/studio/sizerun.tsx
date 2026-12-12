import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Chip, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import Viewport3D from '@/studio/Viewport3D';
import { useApp } from '@/store/useApp';
import { baseSize, gradeDesign, SIZES, Size } from '@/studio/model';
import { bodyOfSize, recommendSize, sizeRun, VERDICT_COLOR } from '@/studio/fitRun';

/** Size-run fit session — every graded size on any body, ease per fit point, recommended size (TUKA-style). */
export default function SizeRun() {
  const d = useApp((s) => s.activeDesign());
  const update = useApp((s) => s.updateDesign);
  const { width } = useWindowDimensions();
  const [bodyKey, setBodyKey] = useState<'mine' | Size>('mine');
  const body = bodyKey === 'mine' ? d.body : bodyOfSize(d, bodyKey);
  const rows = useMemo(() => sizeRun(d, body), [d, body]);
  const rec = recommendSize(rows);
  const [preview, setPreview] = useState<Size>(baseSize(d));
  const base = SIZES.indexOf(baseSize(d));
  // preview: the chosen garment size, worn by the chosen body
  const shown = useMemo(() => {
    const g = gradeDesign(d, SIZES.indexOf(preview) - base);
    g.body = { ...body };
    return g;
  }, [d, preview, body, base]);
  const row = rows.find((r) => r.size === preview)!;
  const worst = [...row.cells].sort((a, b) => a.ease - b.ease)[0]; // the tightest point limits the fit

  const fitToBody = () => {
    // regrade the pattern so the recommended size becomes the base, then match the body
    const steps = SIZES.indexOf(rec) - base;
    update((x) => {
      const g = gradeDesign(x, steps);
      x.pattern = g.pattern;
      x.body = { ...body };
    });
    toast(`Pattern regraded to size ${rec} for this body`);
  };

  return (
    <Screen pad={false} header={<BackHeader title="Size Run Fit" sub={`Recommended ${rec} · base ${baseSize(d)}`} />}>
      <View style={{ height: Math.min(440, Math.max(320, width * 0.8)), backgroundColor: '#EDEBE6' }}>
        <Viewport3D design={shown} motion="drape" playing view="front" style={{ flex: 1 }} />
        <View style={{ position: 'absolute', top: 10, left: 10 }}>
          <Tag label={`Garment ${preview} on ${bodyKey === 'mine' ? 'your body' : `body ${bodyKey}`}`} color="#fff" bg="rgba(0,0,0,0.55)" />
        </View>
      </View>
      <View style={{ padding: 16, gap: 12 }}>
        <T v="eyebrow" color={colors.onSurfaceVariant}>Body</T>
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          <Chip label="Design's body" active={bodyKey === 'mine'} onPress={() => setBodyKey('mine')} />
          {SIZES.map((s) => <Chip key={s} label={`Body ${s}`} active={bodyKey === s} onPress={() => setBodyKey(s)} />)}
        </Row>
        <T v="bodySm" color={colors.onSurfaceVariant}>Bust {body.bust} · Waist {body.waist} · Hip {body.hip} · Shoulder {body.shoulder} cm</T>

        <ScrollView horizontal>
          <View>
            <Row gap={0} style={st.head}>
              <T v="labelLg" style={[st.c, { width: 64 }]}>Size</T>
              {row.cells.map((c) => <T key={c.point} v="labelLg" style={[st.c, st.n]}>{c.point}</T>)}
              <T v="labelLg" style={[st.c, st.n]}>Score</T>
            </Row>
            {rows.map((r) => (
              <Row key={r.size} gap={0} style={[st.row, preview === r.size && { backgroundColor: colors.surfaceLow }]}>
                <View style={[st.c, { width: 64, flexDirection: 'row', gap: 4, alignItems: 'center' }]}>
                  <T v="titleSm" onPress={() => setPreview(r.size)}>{r.size}</T>
                  {r.size === rec ? <Tag label="best" color="#fff" bg={VERDICT_COLOR.good} /> : null}
                </View>
                {r.cells.map((c) => (
                  <View key={c.point} style={[st.c, st.n]}>
                    <View style={[st.cell, { backgroundColor: VERDICT_COLOR[c.verdict] }]}>
                      <Num v="labelLg" color="#fff">{c.ease > 0 ? '+' : ''}{c.ease}</Num>
                    </View>
                  </View>
                ))}
                <Num v="titleSm" style={[st.c, st.n]}>{r.score}</Num>
              </Row>
            ))}
          </View>
        </ScrollView>
        <Row gap={10} style={{ flexWrap: 'wrap' }}>
          {Object.entries(VERDICT_COLOR).map(([k, c]) => <Row key={k} gap={4}><View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: c }} /><T v="labelSm">{k}</T></Row>)}
        </Row>
        <T v="bodySm" color={colors.onSurfaceVariant}>Numbers are ease in cm (garment minus body). Tap a size to see it on the body. Size {preview}: {worst.point} {worst.ease < 0 ? `is ${Math.abs(worst.ease)} cm too tight` : `has ${worst.ease} cm ease (${worst.verdict})`}.</T>
        <Button title={`Regrade pattern to ${rec} for this body`} kind="primary" iconRight="arrow_forward" onPress={fitToBody} />
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  head: { backgroundColor: colors.surfaceLow, borderTopLeftRadius: radius.base, borderTopRightRadius: radius.base },
  row: { borderBottomWidth: 1, borderBottomColor: colors.ghost, alignItems: 'center' },
  c: { paddingVertical: 6, paddingHorizontal: 6 },
  n: { width: 76, alignItems: 'center', textAlign: 'center' },
  cell: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, minWidth: 56, alignItems: 'center' },
});
