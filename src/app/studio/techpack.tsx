import React, { useMemo, useState } from 'react';
import { Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { colors, radius } from '@/theme';
import { BackHeader, Button, LabeledSlider, Num, Row, Screen, Segmented, T, Tag, toast } from '@/components/ui';
import { useApp } from '@/store/useApp';
import { SIZES } from '@/studio/model';
import { buildTechPack, techPackCSV, techPackHTML } from '@/studio/techpack';
import { techPackPDF } from '@/studio/techpackPdf';
import { safeName, saveFile } from '@/studio/saveFile';
import { hasLive, liveSnapshot } from '@/studio/export/live';
import { rupee } from '@/config/pricing';
import { guard, PlanBanner } from '@/studio/StudioChrome';

type Tab = 'pom' | 'bom' | 'cost' | 'make';

/** Tech pack — points of measure, bill of materials, cost sheet, construction; export HTML/PDF and CSV. */
export default function TechPackScreen() {
  const d = useApp((s) => s.activeDesign());
  const [tab, setTab] = useState<Tab>('pom');
  const [labour, setLabour] = useState(180);
  const [margin, setMargin] = useState(55);
  const [rates, setRates] = useState<Record<number, number>>({});
  const t = useMemo(() => buildTechPack(d, { labourPerHour: labour, marginPct: margin, rates }), [d, labour, margin, rates]);

  const exportHTML = async () => {
    if (!guard('creator')) return;
    const images: { label: string; dataUrl: string }[] = [];
    if (hasLive()) { try { images.push({ label: '3D view', dataUrl: `data:image/png;base64,${await liveSnapshot('png')}` }); } catch { /* no 3D view open */ } }
    const html = techPackHTML(t, images);
    if (Platform.OS === 'web') {
      // open a print-ready page: the browser's Print → Save as PDF gives a PDF tech pack
      const w = window.open('', '_blank');
      if (w) { w.document.write(html); w.document.close(); setTimeout(() => w.print(), 400); return; }
    }
    await saveFile(`${safeName(d.name)}-techpack.html`, html, 'text/html').catch((e) => toast(e.message));
  };
  const exportPDF = async () => {
    if (!guard('creator')) return;
    const images: { label: string; jpeg: Uint8Array }[] = [];
    if (hasLive()) {
      try {
        const b64 = await liveSnapshot('jpeg');
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        images.push({ label: '3D view', jpeg: bytes });
      } catch { /* no 3D view open */ }
    }
    await saveFile(`${safeName(d.name)}-techpack.pdf`, techPackPDF(t, images), 'application/pdf').catch((e) => toast(e.message));
  };
  const exportCSV = () => (guard('creator') ? saveFile(`${safeName(d.name)}-techpack.csv`, techPackCSV(t), 'text/csv').catch((e) => toast(e.message)) : undefined);

  return (
    <Screen header={<BackHeader title="Tech Pack" sub={`${d.name} · base size ${t.base}`} />}>
      <PlanBanner need="creator" feature="Tech pack export" />
      <Row gap={8} style={{ marginTop: 12 }}>
        <Button title="PDF" icon="picture_as_pdf" kind="primary" style={{ flex: 1 }} onPress={exportPDF} />
        <Button title="Print" icon="print" kind="outline" style={{ flex: 1 }} onPress={exportHTML} />
        <Button title="CSV (Excel)" icon="table_view" kind="outline" style={{ flex: 1 }} onPress={exportCSV} />
      </Row>
      <Row gap={8} style={{ marginTop: 12, flexWrap: 'wrap' }}>
        <Tag label={`Materials ${rupee(t.cost.materials)}`} />
        <Tag label={`Total cost ${rupee(t.cost.total)}`} />
        <Tag label={`Suggested retail ${rupee(t.cost.suggestedRetail)}`} color="#fff" bg={colors.primary} />
      </Row>
      <Segmented style={{ marginTop: 14 }} value={tab} onChange={setTab} items={[{ key: 'pom', label: 'Measure' }, { key: 'bom', label: 'Materials' }, { key: 'cost', label: 'Cost' }, { key: 'make', label: 'Make' }]} />

      {tab === 'pom' && (
        <ScrollView horizontal style={{ marginTop: 12 }}>
          <View>
            <Row gap={0} style={st.head}>
              <T v="labelLg" style={[st.c, { width: 34 }]}>#</T>
              <T v="labelLg" style={[st.c, { width: 170 }]}>Point of measure</T>
              <T v="labelLg" style={[st.c, { width: 48 }]}>Tol ±</T>
              {SIZES.map((s) => <T key={s} v="labelLg" style={[st.c, st.n, s === t.base && st.base]}>{s}</T>)}
            </Row>
            {t.poms.map((p) => (
              <Row key={p.code} gap={0} style={st.row}>
                <T v="bodySm" style={[st.c, { width: 34 }]}>{p.code}</T>
                <View style={[st.c, { width: 170 }]}><T v="bodySm">{p.name}</T><T v="labelSm" color={colors.onSurfaceVariant}>{p.how}</T></View>
                <Num v="bodySm" style={[st.c, { width: 48 }]}>{p.tol}</Num>
                {SIZES.map((s) => <Num key={s} v="bodySm" style={[st.c, st.n, s === t.base && st.base]}>{p.values[s]}</Num>)}
              </Row>
            ))}
          </View>
        </ScrollView>
      )}

      {tab === 'bom' && (
        <View style={{ marginTop: 12, gap: 8 }}>
          {t.lines.map((l, i) => (
            <View key={i} style={st.card}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Tag label={l.section} />
                <Num v="titleSm">{rupee(Math.round(l.qty * l.rate))}</Num>
              </Row>
              <T v="titleSm" style={{ marginTop: 6 }}>{l.item}</T>
              {l.spec ? <T v="bodySm" color={colors.onSurfaceVariant}>{l.spec}</T> : null}
              <Row gap={8} style={{ marginTop: 6, alignItems: 'center' }}>
                <T v="bodySm">{l.qty} {l.unit} × ₹</T>
                <TextInput
                  defaultValue={String(l.rate)}
                  keyboardType="decimal-pad"
                  onChangeText={(txt) => { const v = parseFloat(txt); if (v >= 0 && v < 1e6) setRates((r) => ({ ...r, [i]: v })); }}
                  style={st.rate}
                  accessibilityLabel={`Rate for ${l.item}`}
                />
                <T v="bodySm" color={colors.onSurfaceVariant} style={{ flex: 1 }} numberOfLines={1}>{l.placement}</T>
              </Row>
            </View>
          ))}
          <T v="bodySm" color={colors.onSurfaceVariant}>Fabric metres come from the real pattern piece areas plus seam allowance and 12% cutting waste. Rates are estimates — type your supplier's rate.</T>
        </View>
      )}

      {tab === 'cost' && (
        <View style={{ marginTop: 12, gap: 12 }}>
          <LabeledSlider label="Tailor labour per hour" value={labour} display={rupee(labour)} min={60} max={600} step={10} onChange={setLabour} />
          <LabeledSlider label="Target margin" value={margin} display={`${margin}%`} min={10} max={80} step={1} onChange={setMargin} />
          {[
            ['Materials', t.cost.materials], ['Stitching labour', t.cost.labour], ['Embellishment labour', t.cost.embellishLabour], ['Overhead (10%)', t.cost.overhead],
          ].map(([k, v]) => <Row key={k as string} style={st.line}><T v="bodyMd" style={{ flex: 1 }}>{k}</T><Num v="titleSm">{rupee(v as number)}</Num></Row>)}
          <Row style={[st.line, { borderBottomWidth: 0 }]}><T v="titleSm" style={{ flex: 1 }}>Total cost</T><Num v="titleLg">{rupee(t.cost.total)}</Num></Row>
          <View style={st.card}><T v="labelLg">Suggested retail (incl. 18% GST)</T><Num v="headlineMd">{rupee(t.cost.suggestedRetail)}</Num></View>
        </View>
      )}

      {tab === 'make' && (
        <View style={{ marginTop: 12, gap: 10 }}>
          {t.steps.map((s, i) => (
            <Row key={i} gap={10} style={{ alignItems: 'flex-start' }}>
              <View style={st.num}><T v="labelLg" color="#fff">{i + 1}</T></View>
              <T v="bodyMd" style={{ flex: 1 }}>{s}</T>
            </Row>
          ))}
        </View>
      )}
    </Screen>
  );
}

const st = StyleSheet.create({
  head: { backgroundColor: colors.surfaceLow, borderTopLeftRadius: radius.base, borderTopRightRadius: radius.base },
  row: { borderBottomWidth: 1, borderBottomColor: colors.ghost },
  c: { paddingVertical: 8, paddingHorizontal: 6 },
  n: { width: 58, textAlign: 'right' },
  base: { backgroundColor: colors.secondaryContainer },
  card: { padding: 12, borderRadius: radius.lg, backgroundColor: colors.surfaceLow },
  rate: { minWidth: 64, borderWidth: 1, borderColor: colors.inputBorder, borderRadius: radius.base, paddingHorizontal: 8, paddingVertical: 4, color: colors.onSurface },
  line: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.ghost },
  num: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
