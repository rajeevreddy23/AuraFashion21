/**
 * Pro Studio panels. Each panel reads the active design from the shared store, so a change made here
 * (ease, colorway, print) shows up in the 2D pattern editor and the 3D drape studio straight away.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { router } from 'expo-router';
import { colors, radius } from '@/theme';
import { Button, Card, Check, Chip, Divider, LabeledSlider, Notice, Num, Row, Segmented, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useApp } from '@/store/useApp';
import { baseSize, FABRIC_PRESETS, Piece, Size, SIZES } from '../model';
import { checkSeams, seamScore, SeamStatus } from './seams';
import { FIT_COLORS, fitMap } from './fitMap';
import { recommendSize, SIZE_CHART } from './sizing';
import { buildMarker, DEFAULT_MARKER, MarkerOptions, markerSVG } from './marker';
import { applyColorway, colorwayOf, contrast, generateColorways, HARMONIES } from './colorways';
import { buildTechPack, techPackCSV } from './techPack';
import { safeName, saveFile } from '../saveFile';
import { hasLive, liveSnapshot } from '../export/live';
import { tileFromImageUri } from '../tilePicker';
import { aiCutout, aiRender, aiTexture, assistantSpec, applySpec, imageTo3D, integrationStatus, RenderScene, StatusResult } from '@/services/integrations';
import { DEMO } from '@/services/api';

const uid = () => Math.random().toString(36).slice(2, 10);
const STATUS_COLOR: Record<SeamStatus, string> = { ok: '#2E7D32', warn: '#E8A33D', bad: '#C62828' };
const STATUS_WORD: Record<SeamStatus, string> = { ok: 'Matches', warn: 'Check', bad: 'Fix' };

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <View style={st.stat}>
      <T v="labelSm" color={colors.onSurfaceVariant}>{label.toUpperCase()}</T>
      <Num v="headlineMd" color={tone ?? colors.onSurface}>{value}</Num>
      {sub ? <T v="bodySm" color={colors.onSurfaceVariant}>{sub}</T> : null}
    </View>
  );
}

/* ================================================================== workflow (stages of a pro garment CAD) */
const STAGES: { icon: string; title: string; sub: string; href?: string; panel?: string }[] = [
  { icon: 'draw', title: 'Sketch', sub: 'Draw on a figure, layers, front and back', href: '/studio/sketch' },
  { icon: 'architecture', title: 'Pattern', sub: 'Pieces, darts, pleats, seam allowance, grading', href: '/studio/pattern' },
  { icon: 'straighten', title: 'Seam check', sub: 'Walk and compare every sewn pair', panel: 'seams' },
  { icon: 'accessibility_new', title: 'Avatar', sub: 'Body measurements, poses, male and female', href: '/studio/avatar' },
  { icon: 'texture', title: 'Fabric', sub: '20 physical fabrics, stretch, bend, weight', href: '/studio/fabric' },
  { icon: 'view_in_ar', title: 'Simulate', sub: 'XPBD cloth, wind, walk, twirl, runway', href: '/studio/drape' },
  { icon: 'thermostat', title: 'Fit map', sub: 'Ease, pressure and size by body zone', panel: 'fit' },
  { icon: 'auto_awesome', title: 'Embellish', sub: 'Zari, sequin, mirror, resham motifs', href: '/studio/motifs' },
  { icon: 'palette', title: 'Colorways', sub: 'Colour versions from one design', panel: 'colors' },
  { icon: 'content_cut', title: 'Marker', sub: 'Nest pieces on the roll, fabric use, cost', panel: 'marker' },
  { icon: 'description', title: 'Tech pack', sub: 'Graded measurements, materials, steps', panel: 'techpack' },
  { icon: 'photo_camera', title: 'AI lab', sub: 'Prints, photoreal renders, photo to 3D', panel: 'ai' },
];

export function WorkflowPanel({ open }: { open: (panel: string) => void }) {
  const d = useApp((s) => s.activeDesign());
  const seams = useMemo(() => checkSeams(d), [d]);
  const fit = useMemo(() => fitMap(d), [d]);
  const size = useMemo(() => recommendSize(d.body), [d.body]);
  const tight = fit.filter((z) => z.status === 'tight').length;
  return (
    <View style={{ gap: 14 }}>
      <Row gap={10} style={{ flexWrap: 'wrap' }}>
        <Stat label="Seams matched" value={`${seamScore(seams)}%`} sub={`${seams.filter((x) => x.status !== 'ok').length} to review`} />
        <Stat label="Fit" value={tight ? `${tight} tight` : 'Good'} sub="zones" tone={tight ? FIT_COLORS.tight : FIT_COLORS.ideal} />
        <Stat label="Base size" value={baseSize(d)} sub={`recommended ${size.size}`} />
      </Row>
      <T v="eyebrow" color={colors.secondary}>Design to production</T>
      <View style={st.grid}>
        {STAGES.map((s, i) => (
          <Pressable key={s.title} onPress={() => (s.href ? router.push(s.href as never) : open(s.panel!))} style={({ pressed }) => [st.stage, pressed && { opacity: 0.7 }]}>
            <Row gap={8}>
              <View style={st.stageNum}><T v="labelSm" color={colors.goldLight}>{String(i + 1).padStart(2, '0')}</T></View>
              <Icon name={s.icon} size={20} color={colors.secondary} />
            </Row>
            <T v="titleSm" style={{ marginTop: 8 }}>{s.title}</T>
            <T v="bodySm" color={colors.onSurfaceVariant}>{s.sub}</T>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/* ================================================================== seam check */
export function SeamPanel() {
  const d = useApp((s) => s.activeDesign());
  const update = useApp((s) => s.updateDesign);
  const checks = useMemo(() => checkSeams(d), [d]);
  return (
    <View style={{ gap: 12 }}>
      <Notice icon="straighten" title={`${seamScore(checks)}% of seams match`} text="Each pair of edges that are sewn together is measured along the curve. Lengths update live as you change the pattern." tone="gold" />
      {checks.map((c) => (
        <Card key={c.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="titleSm">{c.label}</T>
            <Tag label={STATUS_WORD[c.status]} color="#fff" bg={STATUS_COLOR[c.status]} />
          </Row>
          <Row gap={16} style={{ marginTop: 8 }}>
            <View style={{ flex: 1 }}><T v="labelSm" color={colors.onSurfaceVariant}>{c.a.name}</T><Num v="titleLg">{c.a.cm} cm</Num></View>
            <View style={{ flex: 1 }}><T v="labelSm" color={colors.onSurfaceVariant}>{c.b.name}</T><Num v="titleLg">{c.b.cm} cm</Num></View>
            <View style={{ flex: 1 }}><T v="labelSm" color={colors.onSurfaceVariant}>Difference</T><Num v="titleLg" color={STATUS_COLOR[c.status]}>{c.diff > 0 ? '+' : ''}{c.diff}</Num></View>
          </Row>
          <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 6 }}>Target: {c.target}</T>
          {c.status !== 'ok' ? <T v="bodySm" style={{ marginTop: 2 }}>{c.fix}</T> : null}
          {c.id === 'cap' && c.status !== 'ok' && c.diff > 4 ? (
            <Button small kind="tonal" title="Add 0.5 cm armhole ease" style={{ alignSelf: 'flex-start', marginTop: 8 }} onPress={() => { update((x) => { x.pattern.armholeEase = +(x.pattern.armholeEase + 0.5).toFixed(1); }); toast('Armhole ease +0.5 cm'); }} />
          ) : null}
        </Card>
      ))}
      <Button kind="outline" icon="architecture" title="Open the pattern editor" onPress={() => router.push('/studio/pattern')} />
    </View>
  );
}

/* ================================================================== fit map + size */
export function FitPanel() {
  const d = useApp((s) => s.activeDesign());
  const update = useApp((s) => s.updateDesign);
  const zones = useMemo(() => fitMap(d), [d]);
  const [focus, setFocus] = useState<'top' | 'bottom' | 'dress'>('dress');
  const rec = useMemo(() => recommendSize(d.body, focus), [d.body, focus]);
  const max = Math.max(8, ...zones.map((z) => Math.abs(z.ease)).filter((v) => v < 40));
  return (
    <View style={{ gap: 12 }}>
      <Card>
        <T v="titleSm">Fit map by zone</T>
        <T v="bodySm" color={colors.onSurfaceVariant}>Garment minus body. Stretch fabrics can take some negative ease.</T>
        <View style={{ gap: 10, marginTop: 12 }}>
          {zones.map((z) => {
            const w = Math.min(1, Math.abs(z.ease) / max);
            return (
              <View key={z.id}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T v="labelLg">{z.label}</T>
                  <Num v="labelLg" color={FIT_COLORS[z.status]}>{z.ease > 0 ? '+' : ''}{z.ease} cm · {z.status}</Num>
                </Row>
                <View style={st.barTrack}>
                  <View style={[st.barMid]} />
                  <View style={[st.bar, { backgroundColor: FIT_COLORS[z.status], width: `${w * 50}%`, left: z.ease >= 0 ? '50%' : `${50 - w * 50}%` }]} />
                </View>
                <T v="bodySm" color={colors.onSurfaceVariant}>Body {z.body} · garment {z.garment}{z.pressure ? ` · about ${z.pressure} kPa` : ''} · {z.advice}</T>
              </View>
            );
          })}
        </View>
        <Row gap={8} style={{ marginTop: 12, flexWrap: 'wrap' }}>
          <Button small kind="tonal" title="+0.5 cm body ease" onPress={() => update((x) => { x.pattern.ease = +(x.pattern.ease + 0.5).toFixed(1); })} />
          <Button small kind="tonal" title="−0.5 cm body ease" onPress={() => update((x) => { x.pattern.ease = +(x.pattern.ease - 0.5).toFixed(1); })} />
          <Button small kind="ghost" title="Strain heatmap in 3D" icon="thermostat" onPress={() => router.push('/studio/strain')} />
        </Row>
      </Card>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="titleSm">Size recommendation</T>
          <Segmented small items={[{ key: 'dress', label: 'Dress' }, { key: 'top', label: 'Top' }, { key: 'bottom', label: 'Bottom' }]} value={focus} onChange={setFocus} />
        </Row>
        <Row gap={14} style={{ marginTop: 10 }}>
          <Stat label="Best size" value={rec.size} sub={rec.alt ? `or ${rec.alt}` : undefined} />
          <Stat label="Match" value={`${rec.score}%`} />
        </Row>
        <T v="bodySm" style={{ marginTop: 6 }}>{rec.note}</T>
        <Divider style={{ marginVertical: 10 }} />
        <Row style={st.tHead}>{['Size', 'IN', 'UK', 'US', 'EU', 'Bust', 'Waist', 'Hip'].map((h) => <T key={h} v="labelSm" style={st.tCell}>{h}</T>)}</Row>
        {SIZE_CHART.map((r) => (
          <Row key={r.size} style={[st.tRow, r.size === rec.size && { backgroundColor: colors.goldSoft }]}>
            {[r.size, r.IN, r.UK, r.US, r.EU, r.bust, r.waist, r.hip].map((v, i) => <Num key={i} v="bodySm" style={st.tCell}>{String(v)}</Num>)}
          </Row>
        ))}
      </Card>
    </View>
  );
}

/* ================================================================== marker making */
const PART_LABEL: Record<Piece['key'], string> = { front: 'Front', back: 'Back', sleeve: 'Sleeve', skirt: 'Skirt', dupatta: 'Dupatta' };

export function MarkerPanel() {
  const d = useApp((s) => s.activeDesign());
  const [o, setO] = useState<MarkerOptions>({ ...DEFAULT_MARKER, sizes: [baseSize(d)], seam: d.pattern.seam });
  const r = useMemo(() => buildMarker(d, o), [d, o]);
  const toggle = <K extends 'sizes' | 'parts'>(k: K, v: MarkerOptions[K][number]) =>
    setO((p) => {
      const list = p[k] as string[];
      const next = list.includes(v as string) ? list.filter((x) => x !== v) : [...list, v as string];
      return next.length ? { ...p, [k]: next } : p;
    });
  const W = o.fabricWidth, H = Math.max(1, r.length);
  return (
    <View style={{ gap: 12 }}>
      <Row gap={10} style={{ flexWrap: 'wrap' }}>
        <Stat label="Fabric" value={`${r.metres} m`} sub={`${r.metresPerGarment} m per garment`} />
        <Stat label="Utilisation" value={`${r.utilisation}%`} tone={r.utilisation >= 75 ? FIT_COLORS.ideal : r.utilisation >= 55 ? FIT_COLORS.snug : FIT_COLORS.tight} />
        <Stat label="Cost" value={`₹${r.cost.toLocaleString('en-IN')}`} sub={`₹${r.costPerGarment.toLocaleString('en-IN')} each`} />
      </Row>
      <Card>
        <T v="labelLg">Sizes on this marker</T>
        <Row gap={6} style={{ flexWrap: 'wrap', marginTop: 6 }}>{SIZES.map((s) => <Chip key={s} label={s} active={o.sizes.includes(s)} onPress={() => toggle('sizes', s as Size)} />)}</Row>
        <T v="labelLg" style={{ marginTop: 10 }}>Pieces on this fabric</T>
        <Row gap={6} style={{ flexWrap: 'wrap', marginTop: 6 }}>{(Object.keys(PART_LABEL) as Piece['key'][]).map((k) => <Chip key={k} label={PART_LABEL[k]} active={o.parts.includes(k)} onPress={() => toggle('parts', k)} />)}</Row>
        <LabeledSlider label="Fabric width" value={o.fabricWidth} display={`${o.fabricWidth} cm`} min={90} max={180} step={2} onChange={(v) => setO({ ...o, fabricWidth: v })} />
        <LabeledSlider label="Seam allowance" value={o.seam} display={`${o.seam} cm`} min={0.5} max={3} step={0.5} onChange={(v) => setO({ ...o, seam: v })} />
        <LabeledSlider label="Price per metre" value={o.pricePerMetre} display={`₹${o.pricePerMetre}`} min={50} max={5000} step={50} onChange={(v) => setO({ ...o, pricePerMetre: v })} />
        <Check checked={o.allowFlip} onPress={() => setO({ ...o, allowFlip: !o.allowFlip })} label="Allow 180° turns (fabric has no nap or one-way print)" />
      </Card>
      {r.tooWide.length ? <Notice tone="maroon" icon="warning" text={`Wider than the fabric: ${r.tooWide.join(', ')}. Choose a wider fabric or split the piece.`} /> : null}
      <Card style={{ padding: 8 }}>
        <T v="labelSm" color={colors.onSurfaceVariant} style={{ margin: 4 }}>Marker {W} cm × {r.length} cm · selvedge on left and right · grain runs down</T>
        <Svg width="100%" height={Math.min(560, Math.max(160, (H / W) * 320))} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMin meet">
          <Rect x={0} y={0} width={W} height={H} fill={colors.surfaceLow} stroke={colors.outline} strokeWidth={0.4} />
          {r.items.map((i) => {
            const c = ['#9E1B32', '#0F5E6B', '#B08A3E', '#0B5D3F', '#6A1B4D', '#3E4A6B'][SIZES.indexOf(i.size) % 6];
            return (
              <React.Fragment key={i.id}>
                <Polygon points={i.outline.map((q) => `${q.x + i.x},${q.y + i.y}`).join(' ')} fill={c + '30'} stroke={c} strokeWidth={0.35} />
                <SvgText x={i.x + i.w / 2} y={i.y + i.h / 2} fontSize={Math.max(2.5, Math.min(6, i.w / 6))} fill={c} textAnchor="middle">{`${i.size} ${PART_LABEL[i.key]}`}</SvgText>
              </React.Fragment>
            );
          })}
        </Svg>
      </Card>
      <Button kind="outline" icon="download" title="Download marker (SVG, real size)" onPress={() => saveFile(`${safeName(d.name)}-marker.svg`, markerSVG(r, W, d.name), 'image/svg+xml').catch(() => toast('Could not save the file'))} />
    </View>
  );
}

/* ================================================================== colorways */
export function ColorwayPanel() {
  const d = useApp((s) => s.activeDesign());
  const update = useApp((s) => s.updateDesign);
  const [base, setBase] = useState(d.fabrics.skirt.color);
  const suggestions = useMemo(() => (/^#[0-9a-fA-F]{6}$/.test(base) ? generateColorways(base, uid) : []), [base]);
  const saved = d.colorways ?? [];
  const current = colorwayOf(d);
  const Swatches = ({ c }: { c: { skirt: string; blouse: string; dupatta: string; lining: string } }) => (
    <Row gap={0} style={st.swatchRow}>{[c.skirt, c.blouse, c.dupatta, c.lining].map((h, i) => <View key={i} style={[st.swatch, { backgroundColor: h }]} />)}</Row>
  );
  return (
    <View style={{ gap: 12 }}>
      <Card>
        <T v="titleSm">Current colours</T>
        <Swatches c={current} />
        <T v="bodySm" color={colors.onSurfaceVariant}>Skirt · Blouse · Dupatta · Lining. Gold zari contrast on the skirt: {contrast(current.skirt, d.fabrics.skirt.zari)}:1</T>
        <Button small kind="tonal" icon="bookmark_add" title="Save as a colorway" style={{ alignSelf: 'flex-start', marginTop: 8 }} onPress={() => { update((x) => { x.colorways = [...(x.colorways ?? []), { ...colorwayOf(x, `Colorway ${(x.colorways?.length ?? 0) + 1}`), id: uid() }]; }); toast('Colorway saved'); }} />
      </Card>
      <Card>
        <T v="titleSm">Generate from a base colour</T>
        <Row gap={8} style={{ marginTop: 8, alignItems: 'center' }}>
          <View style={[st.swatch, { width: 36, height: 36, borderRadius: 8, backgroundColor: /^#[0-9a-fA-F]{6}$/.test(base) ? base : '#ccc' }]} />
          <TextInput value={base} onChangeText={(t) => setBase(t.startsWith('#') ? t.slice(0, 7) : `#${t.slice(0, 6)}`)} autoCapitalize="characters" style={st.input} accessibilityLabel="Base colour hex" />
        </Row>
        <Row gap={6} style={{ flexWrap: 'wrap', marginTop: 8 }}>{FABRIC_PRESETS.slice(0, 8).map((f) => <Pressable key={f.sku} onPress={() => setBase(f.color)} style={[st.dot, { backgroundColor: f.color }]} accessibilityLabel={f.name} />)}</Row>
        <View style={{ gap: 8, marginTop: 10 }}>
          {suggestions.map((c, i) => (
            <Row key={c.id} gap={10} style={{ alignItems: 'center' }}>
              <View style={{ flex: 1 }}><T v="labelLg">{HARMONIES[i][0].toUpperCase() + HARMONIES[i].slice(1)}</T><Swatches c={c} /></View>
              <Button small kind="outline" title="Apply" onPress={() => { update((x) => applyColorway(x, c)); toast(`${c.name} applied`); }} />
            </Row>
          ))}
        </View>
      </Card>
      {saved.length ? (
        <Card>
          <T v="titleSm">Saved colorways</T>
          {saved.map((c) => (
            <Row key={c.id} gap={10} style={{ alignItems: 'center', marginTop: 8 }}>
              <View style={{ flex: 1 }}><T v="labelLg">{c.name}</T><Swatches c={c} /></View>
              <Button small kind="outline" title="Apply" onPress={() => update((x) => applyColorway(x, c))} />
              <Button small kind="ghost" title="Remove" onPress={() => update((x) => { x.colorways = (x.colorways ?? []).filter((y) => y.id !== c.id); })} />
            </Row>
          ))}
        </Card>
      ) : null}
      <Button kind="outline" icon="view_in_ar" title="See it in 3D" onPress={() => router.push('/studio/drape')} />
    </View>
  );
}

/* ================================================================== tech pack */
export function TechPackPanel() {
  const d = useApp((s) => s.activeDesign());
  const [width, setWidth] = useState(112);
  const tp = useMemo(() => buildTechPack(d, width), [d, width]);
  return (
    <View style={{ gap: 12 }}>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="titleSm">Points of measure (cm)</T>
          <T v="labelSm" color={colors.onSurfaceVariant}>Base {tp.base}</T>
        </Row>
        <Row style={[st.tHead, { marginTop: 8 }]}>{['', 'Tol', ...SIZES].map((h, i) => <T key={i} v="labelSm" style={[st.tCell, i === 0 && { flex: 2.6, textAlign: 'left' }]}>{h}</T>)}</Row>
        {tp.poms.map((p) => (
          <Row key={p.code} style={st.tRow}>
            <T v="bodySm" style={[st.tCell, { flex: 2.6, textAlign: 'left' }]}>{p.code} {p.label}</T>
            <Num v="bodySm" style={st.tCell}>±{p.tol}</Num>
            {SIZES.map((s) => <Num key={s} v="bodySm" style={[st.tCell, s === tp.base && { fontWeight: '700' }]}>{String(p.values[s])}</Num>)}
          </Row>
        ))}
      </Card>
      <Card>
        <T v="titleSm">Bill of materials</T>
        <Segmented small style={{ marginTop: 8 }} items={[{ key: '112', label: '112 cm roll' }, { key: '140', label: '140 cm' }, { key: '150', label: '150 cm' }]} value={String(width) as '112' | '140' | '150'} onChange={(k) => setWidth(Number(k))} />
        {tp.bom.map((b, i) => (
          <Row key={i} gap={10} style={{ marginTop: 8, alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <T v="labelLg">{b.item}</T>
              <T v="bodySm" color={colors.onSurfaceVariant}>{b.detail}{b.note ? ` · ${b.note}` : ''}</T>
            </View>
            <Num v="labelLg">{b.qty} {b.unit}</Num>
          </Row>
        ))}
      </Card>
      <Card>
        <T v="titleSm">Construction steps</T>
        {tp.steps.map((s, i) => <T key={i} v="bodySm" style={{ marginTop: 6 }}>{i + 1}. {s}</T>)}
      </Card>
      <Button kind="primary" icon="download" title="Download tech pack (CSV for Excel or Sheets)" onPress={() => saveFile(`${safeName(d.name)}-techpack.csv`, techPackCSV(tp), 'text/csv').catch(() => toast('Could not save the file'))} />
      <Button kind="outline" icon="factory" title="Send to a boutique for production" onPress={() => router.push('/custom/request')} />
    </View>
  );
}

/* ================================================================== AI lab */
const SCENES: { k: RenderScene; l: string }[] = [
  { k: 'studio', l: 'Studio' }, { k: 'runway', l: 'Runway' }, { k: 'palace', l: 'Palace' }, { k: 'garden', l: 'Garden' }, { k: 'beach', l: 'Beach' }, { k: 'night', l: 'Reception' },
];

export function AILabPanel() {
  const d = useApp((s) => s.activeDesign());
  const update = useApp((s) => s.updateDesign);
  const [status, setStatus] = useState<StatusResult | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [prompt, setPrompt] = useState('Emerald and gold paisley jaal, Banarasi style');
  const [print, setPrint] = useState<string | null>(null);
  const [scene, setScene] = useState<RenderScene>('palace');
  const [photo, setPhoto] = useState<string | null>(null);
  const [brief, setBrief] = useState('Maroon bridal lehenga in Kanchipuram silk, zari border, full sleeves, sweetheart neck, necklace and latkans');
  const [briefNote, setBriefNote] = useState<string | null>(null);

  useEffect(() => { integrationStatus().then(setStatus); }, []);
  const on = (id: 'fal' | 'llm' | 'meshy') => !!status && status.mode === 'live' && !!status.items.find((i) => i.id === id)?.configured;

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try { await fn(); } catch (e) { toast(e instanceof Error ? e.message : 'Something went wrong'); } finally { setBusy(null); }
  };

  return (
    <View style={{ gap: 12 }}>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="titleSm">Connections</T>
          <Tag label={!status ? 'Checking' : status.backend ? (status.mode === 'live' ? 'Live' : 'Demo mode') : 'No backend yet'} />
        </Row>
        {(status?.items ?? []).map((i) => (
          <Row key={i.id} gap={8} style={{ marginTop: 8 }}>
            <Icon name={on(i.id) ? 'check_circle' : 'radio_button_unchecked'} size={18} color={on(i.id) ? colors.success : colors.outline} />
            <View style={{ flex: 1 }}>
              <T v="labelLg">{i.name}</T>
              <T v="bodySm" color={colors.onSurfaceVariant}>{i.purpose}{on(i.id) ? '' : ` · add ${i.env[0]} on the server`}</T>
            </View>
          </Row>
        ))}
        {DEMO ? <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 8 }}>Set EXPO_PUBLIC_API_URL to connect the backend. Until then these tools show demo results.</T> : null}
      </Card>

      <Card>
        <T v="titleSm">Design brief to full design</T>
        <T v="bodySm" color={colors.onSurfaceVariant}>{on('llm') ? 'AI designer reads your brief.' : 'On-device reader (AI designer switches on with an LLM key).'}</T>
        <TextInput value={brief} onChangeText={setBrief} multiline style={[st.input, { minHeight: 70, marginTop: 8 }]} accessibilityLabel="Design brief" />
        {briefNote ? <T v="bodySm" style={{ marginTop: 6 }}>{briefNote}</T> : null}
        <Button style={{ marginTop: 8 }} kind="gold" icon="auto_awesome" title="Build this design" loading={busy === 'brief'} onPress={() => run('brief', async () => {
          const r = await assistantSpec(brief);
          update((x) => applySpec(x, r.spec, uid));
          setBriefNote(r.notes ?? (r.ai ? 'Applied from the AI designer.' : 'Applied from the on-device reader.'));
          toast('Design updated. Undo is available');
        })} />
      </Card>

      <Card>
        <T v="titleSm">AI fabric print</T>
        <TextInput value={prompt} onChangeText={setPrompt} style={[st.input, { marginTop: 8 }]} accessibilityLabel="Print description" />
        <Button style={{ marginTop: 8 }} kind="tonal" icon="texture" title="Generate print" loading={busy === 'print'} onPress={() => run('print', async () => {
          const r = await aiTexture(prompt);
          if (!r.image) { toast('Connect the backend to generate prints'); return; }
          setPrint(r.image);
        })} />
        {print ? (
          <>
            <Image source={{ uri: print }} style={st.preview} resizeMode="cover" />
            <Row gap={8} style={{ flexWrap: 'wrap' }}>
              <Button small kind="outline" title="Use on skirt (all over)" onPress={() => run('apply', async () => {
                const tile = await tileFromImageUri(print, 'AI print');
                update((x) => { x.motifs = [...x.motifs, { uid: uid(), shape: 'image', zone: 'skirt-allover', technique: 'print', sizeCm: 14, spacingCm: 14, color: x.fabrics.skirt.color, tile }]; });
                toast('Print added to the skirt');
              })} />
              <Button small kind="ghost" title="Download" onPress={() => saveFile(`${safeName(d.name)}-print.png`, { base64: print.split(',')[1] }, print.startsWith('data:image/png') ? 'image/png' : 'image/jpeg').catch(() => toast('Could not save'))} />
            </Row>
          </>
        ) : null}
      </Card>

      <Card>
        <T v="titleSm">Photoreal render</T>
        <T v="bodySm" color={colors.onSurfaceVariant}>Takes a snapshot of the 3D studio and turns it into a fashion photo.</T>
        <Row gap={6} style={{ flexWrap: 'wrap', marginTop: 8 }}>{SCENES.map((s) => <Chip key={s.k} label={s.l} active={scene === s.k} onPress={() => setScene(s.k)} />)}</Row>
        <Button style={{ marginTop: 8 }} kind="tonal" icon="photo_camera" title={hasLive() ? 'Render photo' : 'Open 3D studio first'} loading={busy === 'render'} onPress={() => {
          if (!hasLive()) { router.push('/studio/drape'); return; }
          run('render', async () => { const snap = await liveSnapshot('jpeg'); const r = await aiRender(snap, scene); setPhoto(r.image); if (r.mock) toast('Demo render: add FAL_KEY for photoreal'); });
        }} />
        {photo ? (
          <>
            <Image source={{ uri: photo }} style={[st.preview, { aspectRatio: 3 / 4 }]} resizeMode="contain" />
            <Button small kind="ghost" title="Download photo" onPress={() => saveFile(`${safeName(d.name)}-render.jpg`, { base64: photo.split(',')[1] }, 'image/jpeg').catch(() => toast('Could not save'))} />
          </>
        ) : null}
      </Card>

      <Card>
        <T v="titleSm">Photo to 3D model</T>
        <T v="bodySm" color={colors.onSurfaceVariant}>Turn a photo of jewellery, a clutch or a prop into a GLB model you can open in Blender.</T>
        <Button style={{ marginTop: 8 }} kind="tonal" icon="view_in_ar" title={on('meshy') ? 'Build GLB from the current render' : 'Needs MESHY_API_KEY on the server'} disabled={!on('meshy') || !photo} loading={busy === '3d'} onPress={() => run('3d', async () => {
          const r = await imageTo3D(photo!, (p) => setBriefNote(`3D model ${p}%`));
          if (r.glb) await saveFile(`${safeName(d.name)}-model.glb`, { base64: r.glb }, 'model/gltf-binary');
        })} />
        <Button small kind="ghost" style={{ alignSelf: 'flex-start' }} title="Clean a photo background" disabled={!photo} onPress={() => run('cut', async () => { const r = await aiCutout(photo!); setPhoto(r.image); })} />
      </Card>
      {busy ? <ActivityIndicator color={colors.secondary} /> : null}
    </View>
  );
}

const st = StyleSheet.create({
  stat: { flexGrow: 1, minWidth: 100, backgroundColor: colors.surfaceLowest, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.hairline, padding: 12, gap: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stage: { flexGrow: 1, flexBasis: 150, backgroundColor: colors.surfaceLowest, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.hairline, padding: 12 },
  stageNum: { backgroundColor: colors.primary, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  barTrack: { height: 10, borderRadius: 5, backgroundColor: colors.surfaceContainer, marginVertical: 4, overflow: 'hidden' },
  barMid: { position: 'absolute', left: '50%', top: 0, bottom: 0, width: 1, backgroundColor: colors.outline },
  bar: { position: 'absolute', top: 0, bottom: 0, borderRadius: 5 },
  tHead: { borderBottomWidth: 1, borderBottomColor: colors.hairline, paddingBottom: 4 },
  tRow: { paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: colors.ghost },
  tCell: { flex: 1, textAlign: 'center' },
  swatchRow: { borderRadius: 8, overflow: 'hidden', marginVertical: 6, height: 26 },
  swatch: { flex: 1, height: 26 },
  dot: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: colors.hairline },
  input: { flex: 1, borderWidth: 1, borderColor: colors.inputBorder, borderRadius: radius.base, paddingHorizontal: 10, paddingVertical: 8, color: colors.onSurface, fontSize: 14 },
  preview: { width: '100%', aspectRatio: 1, borderRadius: radius.lg, marginVertical: 8, backgroundColor: colors.surfaceLow },
});
