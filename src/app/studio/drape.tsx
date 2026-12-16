import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { radius, shadow } from '@/theme';
import { colors } from '@/studio/atelier';
import { Button, IconBtn, LabeledSlider, Num, Row, Screen, Segmented, Slider, T, Tag, toast } from '@/components/ui';
import { CAMERA_SHOTS, DEFAULT_RENDER, LIGHT_RIGS, RenderSettings } from '@/studio/render';
import { GROUPS } from '@/studio/toolCatalog';
import { Icon } from '@/components/Icon';
import Viewport3D from '@/studio/Viewport3D';
import PatternCanvas from '@/studio/PatternCanvas';
import type { ClothTool, Motion, SimStatsOut, View3D } from '@/studio/Garment3D';
import SimPanel, { withFabric } from '@/studio/SimPanel';
import AccessoryPanel from '@/studio/AccessoryPanel';
import VersionPanel from '@/studio/VersionPanel';
import AssistantPanel from '@/studio/AssistantPanel';
import { useVersions } from '@/studio/projectStore';
import TimelinePanel, { DEFAULT_SEQUENCE, MOTIONS } from '@/studio/TimelinePanel';
import type { Clip } from '@/studio/physics/rig';
import ExportSheet from '@/studio/ExportSheet';
import { DEFAULT_SIM, SimSettings } from '@/studio/physics/rig';
import { useApp } from '@/store/useApp';
import { BODY_ARCHETYPES, computeStrain, MALE_ARCHETYPES, TRIMS } from '@/studio/model';
import { EYE_COLORS, HAIR_COLORS, HAIR_STYLES, SKIN_TONES } from '@/studio/humanPalette';
import { guard, StudioNav } from '@/studio/StudioChrome';

type Mode = '3d' | '2d' | 'split' | 'stress';
type Tab = 'sim' | 'avatar' | 'look' | 'motion' | 'layers' | 'trims' | 'acc' | 'fit' | 'ai' | 'versions' | 'tools';
/** the inspector: one panel at a time, like a desktop 3D garment app, so nothing is buried in a long scroll */
const TABS: { k: Tab; l: string; i: string }[] = [
  { k: 'sim', l: 'Simulate', i: 'tune' },
  { k: 'avatar', l: 'Avatar', i: 'person' },
  { k: 'look', l: 'Realism', i: 'light_mode' },
  { k: 'motion', l: 'Motion', i: 'directions_walk' },
  { k: 'layers', l: 'Garment', i: 'layers' },
  { k: 'trims', l: 'Trims', i: 'brush' },
  { k: 'acc', l: 'Jewellery', i: 'diamond' },
  { k: 'fit', l: 'Fit', i: 'thermostat' },
  { k: 'ai', l: 'AI', i: 'auto_awesome' },
  { k: 'versions', l: 'Versions', i: 'history' },
  { k: 'tools', l: 'All tools', i: 'apps' },
];

const LAYERS = [
  { id: 'skirt', name: 'Lehenga Skirt', icon: 'downloading', tagKey: 'kali' as const },
  { id: 'blouse', name: 'Blouse Front Panel', icon: 'styler', tagKey: 'neck' as const },
  { id: 'dupatta', name: 'Embroidered Dupatta', icon: 'downloading', tagKey: 'dup' as const },
  { id: 'lining', name: 'Can-Can & Inner Lining', icon: 'layers', tagKey: 'lin' as const },
  { id: 'accessories', name: 'Jewellery & Accessories', icon: 'diamond', tagKey: 'acc' as const },
];

export default function Drape() {
  const d = useApp((s) => s.activeDesign());
  const update = useApp((s) => s.updateDesign);
  const undo = useApp((s) => s.undo);
  const redo = useApp((s) => s.redo);
  const { width, height: winH } = useWindowDimensions();
  const wide = width >= 980;
  const [mode, setMode] = useState<Mode>('3d');
  const [tab, setTab] = useState<Tab>('sim');
  // realistic photo-studio light by default; every look, shot and exposure is one tap in the Realism panel
  const [look, setLook] = useState<RenderSettings>({ ...DEFAULT_RENDER, rig: 'atelier', exposure: 1.1 });
  const setLookPart = (p: Partial<RenderSettings>) => setLook((r) => ({ ...r, ...p }));
  const [motion, setMotion] = useState<Motion>('drape');
  const [seq, setSeq] = useState<Clip[]>(DEFAULT_SEQUENCE);
  const [useSeq, setUseSeq] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [view, setView] = useState<View3D>('front');
  const [wire, setWire] = useState(false);
  const [sim, setSim] = useState<SimSettings>(DEFAULT_SIM);
  const lastSaved = useVersions((s) => s.lastSaved);
  const wind = sim.wind;
  const setWind = (w: number) => setSim((s) => ({ ...s, wind: w }));
  const [restart, setRestart] = useState(0);
  const [tool, setTool] = useState<ClothTool>('off');
  const [exportOpen, setExportOpen] = useState(false);
  const [stats, setStats] = useState<SimStatsOut>({ fps: 0, frame: 0, polys: 0 });
  const [scale, setScale] = useState(1.25);
  const [normal, setNormal] = useState(0.85);
  const strain = useMemo(() => computeStrain(d), [d]);
  const worst = strain.reduce((a, b) => (b.kpa > a.kpa ? b : a));
  const vpH = wide ? Math.max(460, Math.min(820, winH - 340)) : Math.min(520, Math.max(380, width * 0.95));

  const tagFor = (k: (typeof LAYERS)[number]['tagKey']) =>
    k === 'kali' ? `${d.pattern.kaliCount} Kali` : k === 'neck' ? 'Sweetheart' : k === 'dup' ? `${(d.pattern.dupattaLength / 100).toFixed(1)}m` : k === 'acc' ? `${(d.accessories ?? []).length} items` : 'Can-can';
  const subFor = (id: string) => {
    if (id === 'accessories') return (d.accessories ?? []).length ? 'Simulated chains, tassels and buttons' : 'None added yet';
    const f = id === 'skirt' ? d.fabrics.skirt : id === 'blouse' ? d.fabrics.blouse : id === 'dupatta' ? d.fabrics.dupatta : d.fabrics.lining;
    return `${f.name.split(' ').slice(-2).join(' ')} ${f.gsm}gsm • ${id === 'skirt' ? (d.pattern.flare > 0.6 ? 'Heavy Flare' : 'A-line') : id === 'lining' ? '3-tier mesh' : f.embroidery}`;
  };

  const viewport = (h: number, heat = false) => (
    <View style={{ height: h }}>
      <Viewport3D style={{ flex: 1 }} design={d} motion={motion} sequence={useSeq ? seq : undefined} playing={playing} view={view} wireframe={wire} sim={sim} restartKey={restart} heatmap={heat ? strain : null} render={look} onStats={setStats} clothTool={sim.sewn ? tool : 'off'} onToolUse={(m) => toast(m)} />
      {/* HUD */}
      <Row gap={6} style={[st.hud, { pointerEvents: "none" }]}>
        <View style={[st.dot, { backgroundColor: stats.fps > 40 ? '#2EBD6B' : '#E0A800' }]} />
        <T color={colors.onSurface} v="labelMd">XPBD cloth • {stats.fps} fps</T>
        <T v="labelMd" color={colors.outline}>|</T>
        <T color={colors.onSurface} v="labelMd">{stats.particles ?? 0} particles • {stats.simMs ?? 0} ms</T>
      </Row>
      {/* left tool palette: every button does what it says */}
      <View style={st.palette}>
        <IconBtn name="restart_alt" size={18} accessibilityLabel="Restart simulation" onPress={() => { setRestart((r) => r + 1); toast('Simulation restarted from the pattern'); }} />
        <IconBtn name="view_in_ar" size={18} accessibilityLabel="Edit avatar" onPress={() => router.push('/studio/avatar')} />
        <IconBtn name="texture" size={18} accessibilityLabel="Edit fabric" onPress={() => router.push('/studio/fabric')} />
        <IconBtn
          name="push_pin"
          size={18}
          bg={sim.sewn && tool === 'pin' ? colors.primarySoft : undefined}
          color={sim.sewn && tool === 'pin' ? colors.primary : undefined}
          accessibilityLabel="Pin tool"
          onPress={() => {
            if (!sim.sewn) { setSim((s) => ({ ...s, sewn: true })); setTool('pin'); toast('Sewn blouse on. Click the blouse to pin a point'); return; }
            const next = tool === 'pin' ? 'off' : 'pin';
            setTool(next);
            toast(next === 'pin' ? 'Pin: click the blouse to hold a point, click it again to release' : 'Pin tool off');
          }}
        />
        <IconBtn
          name="link"
          size={18}
          bg={sim.sewn && tool === 'tack' ? colors.primarySoft : undefined}
          color={sim.sewn && tool === 'tack' ? colors.primary : undefined}
          accessibilityLabel="Tack tool"
          onPress={() => {
            if (!sim.sewn) { setSim((s) => ({ ...s, sewn: true })); setTool('tack'); toast('Sewn blouse on. Click two points on the blouse to tack them'); return; }
            const next = tool === 'tack' ? 'off' : 'tack';
            setTool(next);
            toast(next === 'tack' ? 'Tack: click two points on the blouse to stitch them together (or fold)' : 'Tack tool off');
          }}
        />
      </View>
      {/* right view controls */}
      <View style={st.views}>
        {(['front', 'back', 'side', '360'] as View3D[]).map((v) => (
          <Pressable key={v} onPress={() => setView(v)} style={[st.viewBtn, view === v && { backgroundColor: colors.primarySoft }]}>
            {v === '360' ? <Icon name="3d_rotation" size={18} color={view === v ? colors.primary : colors.onSurface} /> : <T v="labelMd" color={view === v ? colors.primary : colors.onSurface}>{v[0].toUpperCase() + v.slice(1)}</T>}
          </Pressable>
        ))}
        <Pressable onPress={() => setWire(!wire)} style={[st.viewBtn, wire && { backgroundColor: colors.primarySoft }]}>
          <Icon name="grid_4x4" size={18} color={wire ? colors.primary : colors.onSurface} />
        </Pressable>
      </View>
      {/* timeline */}
      <View style={st.timeline}>
        <Row gap={8} style={{ flexWrap: 'wrap', rowGap: 6 }}>
          <IconBtn name={playing ? 'pause' : 'play_arrow'} bg={colors.primary} color="#fff" size={20} onPress={() => setPlaying(!playing)} style={{ width: 36, height: 36 }} />
          <IconBtn name="replay" size={20} onPress={() => setRestart((r) => r + 1)} style={{ width: 32, height: 32 }} />
          <Num v="labelMd" numberOfLines={1}>{(stats.time ?? 0).toFixed(1)}<T v="labelMd" color={colors.outline}> s</T></Num>
          <Row gap={2} style={st.wind}><Icon name="air" size={14} color={colors.primary} /><Num v="labelMd" color={colors.primary}>{wind.toFixed(1)} m/s</Num></Row>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, maxWidth: '100%' }} contentContainerStyle={st.motion}>
            {MOTIONS.map(({ k: m, l }) => {
              const on = useSeq ? seq[stats.clip ?? -1]?.motion === m : motion === m;
              return (
                <Pressable key={m} onPress={() => { setUseSeq(false); setMotion(m); setPlaying(true); }} style={[st.motionBtn, on && { backgroundColor: colors.surfaceLowest, ...shadow }]} accessibilityRole="button" accessibilityState={{ selected: on }}>
                  <T v="labelMd" color={on ? colors.primary : colors.onSurfaceVariant}>{l}</T>
                </Pressable>
              );
            })}
          </ScrollView>
        </Row>
        <Row gap={8} style={{ marginTop: 2 }}>
          <T v="labelSm" color={colors.outline}>Wind</T>
          <View style={{ flex: 1 }}><Slider value={wind} min={0} max={8} step={0.1} onChange={setWind} /></View>
          <T v="labelSm" color={colors.outline}>×{sim.speed.toFixed(2)}</T>
        </Row>
      </View>
    </View>
  );

  const panel = (
    <View style={{ gap: 0 }}>
      {tab === 'sim' && (
        <>
          <SimPanel
            design={d}
            settings={sim}
            onChange={(p) => setSim((s) => ({ ...s, ...p }))}
            onPickFabric={(part, f) => {
              if (d.locked.includes(part)) { toast(`The ${part} layer is locked — unlock it below to change its fabric`); return; }
              update((x) => { x.fabrics[part] = withFabric(x.fabrics[part], f); });
            }}
          />
        </>
      )}
      {tab === 'avatar' && (
        <>
        <View style={st.panel}>
          <T color={colors.onSurface} v="titleSm">Avatar</T>
          <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginBottom: 10 }}>A sculpted, life-size person built from your measurements. Every change shows on the model at once.</T>
          <Row gap={8}>
            {([['human', 'Real person'], ['mannequin', 'Dress form']] as const).map(([k2, l]) => {
              const on = (d.avatarStyle ?? 'human') === k2;
              return (
                <Pressable key={k2} onPress={() => update((x) => { x.avatarStyle = k2; })} style={[st.lookBtn, { flex: 1, justifyContent: 'center' }, on && st.lookOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
                  <Icon name={k2 === 'human' ? 'person' : 'checkroom'} size={16} color={on ? colors.primary : colors.onSurfaceVariant} />
                  <T v="labelMd" color={on ? colors.primary : colors.onSurface}>{l}</T>
                </Pressable>
              );
            })}
          </Row>
        </View>
        <View style={st.panel}>
          <T color={colors.onSurface} v="titleSm" style={{ marginBottom: 10 }}>Skin tone</T>
          <View style={st.grid}>
            {SKIN_TONES.map((t) => {
              const on = (d.skin ?? '#E5B58E').toLowerCase() === t.color.toLowerCase();
              return (
                <Pressable key={t.id} onPress={() => update((x) => { x.skin = t.color; x.avatarStyle = 'human'; })} style={[st.lookBtn, on && st.lookOn]} accessibilityRole="button" accessibilityLabel={`Skin tone ${t.label}`} accessibilityState={{ selected: on }}>
                  <View style={[st.lookSw, { backgroundColor: t.color, width: 18, height: 18, borderRadius: 9 }]} />
                  <T v="labelMd" color={on ? colors.primary : colors.onSurface}>{t.label}</T>
                </Pressable>
              );
            })}
          </View>
        </View>
        <View style={st.panel}>
          <T color={colors.onSurface} v="titleSm" style={{ marginBottom: 10 }}>Hair</T>
          <View style={st.grid}>
            {HAIR_STYLES.map((h) => {
              const on = (d.hairStyle ?? (d.sex === 'm' ? 'short' : 'bun')) === h.id;
              return (
                <Pressable key={h.id} onPress={() => update((x) => { x.hairStyle = h.id; })} style={[st.lookBtn, on && st.lookOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
                  <T v="labelMd" color={on ? colors.primary : colors.onSurface}>{h.label}</T>
                </Pressable>
              );
            })}
          </View>
          <View style={[st.grid, { marginTop: 10 }]}>
            {HAIR_COLORS.map((h) => {
              const on = (d.hairColor ?? '') === h.color;
              return (
                <Pressable key={h.id} onPress={() => update((x) => { x.hairColor = h.color; })} style={[st.lookBtn, on && st.lookOn]} accessibilityRole="button" accessibilityLabel={`Hair colour ${h.label}`} accessibilityState={{ selected: on }}>
                  <View style={[st.lookSw, { backgroundColor: h.color }]} />
                  <T v="labelMd" color={on ? colors.primary : colors.onSurface}>{h.label}</T>
                </Pressable>
              );
            })}
          </View>
          <T color={colors.onSurface} v="titleSm" style={{ marginTop: 14, marginBottom: 10 }}>Eyes</T>
          <View style={st.grid}>
            {EYE_COLORS.map((h) => {
              const on = (d.eyeColor ?? '#4a2b18') === h.color;
              return (
                <Pressable key={h.id} onPress={() => update((x) => { x.eyeColor = h.color; })} style={[st.lookBtn, on && st.lookOn]} accessibilityRole="button" accessibilityLabel={`Eye colour ${h.label}`} accessibilityState={{ selected: on }}>
                  <View style={[st.lookSw, { backgroundColor: h.color }]} />
                  <T v="labelMd" color={on ? colors.primary : colors.onSurface}>{h.label}</T>
                </Pressable>
              );
            })}
          </View>
        </View>
        <View style={st.panel}>
          <T color={colors.onSurface} v="titleSm" style={{ marginBottom: 10 }}>Body shape</T>
          <View style={st.grid}>
            {(d.sex === 'm' ? MALE_ARCHETYPES : BODY_ARCHETYPES).map((a) => (
              <Pressable key={a.id} onPress={() => update((x) => { x.body = { ...x.body, ...a.body }; })} style={st.lookBtn} accessibilityRole="button">
                <T color={colors.onSurface} v="labelMd">{a.label}</T>
              </Pressable>
            ))}
          </View>
          <View style={{ marginTop: 10 }}>
            <LabeledSlider label="Height" value={d.body.height} display={`${Math.round(d.body.height)} cm`} min={140} max={195} step={1} onChange={(v) => update((x) => { x.body.height = v; })} />
            <LabeledSlider label="Bust" value={d.body.bust} display={`${Math.round(d.body.bust)} cm`} min={70} max={130} step={1} onChange={(v) => update((x) => { x.body.bust = v; })} />
            <LabeledSlider label="Waist" value={d.body.waist} display={`${Math.round(d.body.waist)} cm`} min={55} max={120} step={1} onChange={(v) => update((x) => { x.body.waist = v; })} />
            <LabeledSlider label="Hip" value={d.body.hip} display={`${Math.round(d.body.hip)} cm`} min={75} max={140} step={1} onChange={(v) => update((x) => { x.body.hip = v; })} />
            <LabeledSlider label="Shoulder" value={d.body.shoulder} display={`${Math.round(d.body.shoulder)} cm`} min={32} max={54} step={0.5} onChange={(v) => update((x) => { x.body.shoulder = v; })} />
          </View>
          <Button title="Full avatar editor" icon="accessibility_new" small kind="tonal" style={{ alignSelf: 'flex-start', marginTop: 12 }} onPress={() => router.push('/studio/avatar')} />
        </View>
        </>
      )}
      {tab === 'look' && (
        <>
        <View style={st.panel}>
          <T color={colors.onSurface} v="titleSm">Lighting</T>
          <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginBottom: 10 }}>{LIGHT_RIGS.find((r) => r.id === look.rig)?.note}</T>
          <View style={st.grid}>
            {LIGHT_RIGS.map((r) => (
              <Pressable key={r.id} onPress={() => setLookPart({ rig: r.id, background: undefined, floor: undefined })} style={[st.lookBtn, look.rig === r.id && st.lookOn]} accessibilityRole="button" accessibilityState={{ selected: look.rig === r.id }}>
                <View style={[st.lookSw, { backgroundColor: r.background }]} />
                <T v="labelMd" color={look.rig === r.id ? colors.primary : colors.onSurface} numberOfLines={1}>{r.label}</T>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={st.panel}>
          <T color={colors.onSurface} v="titleSm" style={{ marginBottom: 10 }}>Camera shot</T>
          <View style={st.grid}>
            {CAMERA_SHOTS.map((c) => {
              const on = look.zoom === c.zoom && look.height === c.height;
              return (
                <Pressable key={c.id} onPress={() => setLookPart({ zoom: c.zoom, height: c.height, fov: c.fov })} style={[st.lookBtn, on && st.lookOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
                  <T v="labelMd" color={on ? colors.primary : colors.onSurface} numberOfLines={1}>{c.label}</T>
                </Pressable>
              );
            })}
          </View>
        </View>
        <View style={st.panel}>
          <LabeledSlider label="Exposure" value={look.exposure} display={look.exposure.toFixed(2)} min={0.5} max={1.8} step={0.05} onChange={(v) => setLookPart({ exposure: v })} />
          <LabeledSlider label="Key light angle" value={look.keyAngle} display={`${Math.round(look.keyAngle)}°`} min={-90} max={90} step={5} onChange={(v) => setLookPart({ keyAngle: v })} />
          <Row gap={8} style={{ marginTop: 8 }}>
            {(['plain', 'grid', 'none'] as const).map((f) => {
              const cur = look.floor ?? LIGHT_RIGS.find((r) => r.id === look.rig)?.floor;
              return (
                <Pressable key={f} onPress={() => setLookPart({ floor: f })} style={[st.lookBtn, { flex: 1 }, cur === f && st.lookOn]}>
                  <T v="labelMd" color={cur === f ? colors.primary : colors.onSurface}>{f === 'plain' ? 'Seamless floor' : f === 'grid' ? 'Grid floor' : 'No floor'}</T>
                </Pressable>
              );
            })}
          </Row>
          <Button title="Open Render studio" icon="camera" small kind="tonal" style={{ alignSelf: 'flex-start', marginTop: 12 }} onPress={() => router.push('/studio/render')} />
        </View>
        </>
      )}
      {tab === 'motion' && (
          <View style={st.panel}>
            <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
              <T color={colors.onSurface} v="titleSm">Motion timeline</T>
              <Pressable onPress={() => { setUseSeq(!useSeq); setPlaying(true); setRestart((r) => r + 1); }} style={[st.seqBtn, useSeq && { backgroundColor: colors.primary }]} accessibilityRole="switch" accessibilityState={{ checked: useSeq }} accessibilityLabel="Play the timeline">
                <Icon name={useSeq ? 'stop' : 'play_arrow'} size={16} color={useSeq ? colors.white : colors.primary} />
                <T v="labelMd" color={useSeq ? colors.white : colors.primary}>{useSeq ? 'Stop timeline' : 'Play timeline'}</T>
              </Pressable>
            </Row>
            <TimelinePanel seq={seq} onChange={setSeq} active={useSeq} current={stats.clip ?? -1} />
          </View>
      )}
      {tab === 'layers' && (
        <View style={{ marginTop: 16 }}>
        <Segmented
          style={{ marginBottom: 16 }}
          value={d.type}
          onChange={(t) => update((x) => { x.type = t; })}
          items={[
            { key: 'lehenga', label: 'Lehenga' },
            { key: 'gown', label: 'Gown' },
            { key: 'saree', label: 'Saree' },
            { key: 'blouse', label: 'Blouse' },
          ]}
        />
        <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
          <Row gap={8}><View style={st.num}><T v="labelMd" color="#fff">2</T></View><T color={colors.onSurface} v="headlineSm">Garment Components</T></Row>
          <Button title="Show all" icon="visibility" small kind="tonal" onPress={() => update((x) => { x.hidden = []; })} />
        </Row>
        <View style={{ gap: 10, marginTop: 12 }}>
          {LAYERS.filter((l) => !(d.type === 'blouse' && (l.id === 'skirt' || l.id === 'lining'))).map((l) => {
            const hidden = d.hidden.includes(l.id);
            const locked = d.locked.includes(l.id);
            return (
              <View key={l.id} style={st.layer}>
                <View style={st.layerIcon}><Icon name={l.icon} size={20} color={colors.secondary} /></View>
                <View style={{ flex: 1 }}>
                  <Row gap={6}><T color={colors.onSurface} v="titleSm" numberOfLines={1} style={{ flexShrink: 1 }}>{l.name}</T><Tag label={tagFor(l.tagKey)} /></Row>
                  <T v="bodySm" color={colors.onSurfaceVariant} numberOfLines={1}>{subFor(l.id)}</T>
                </View>
                <IconBtn name={hidden ? 'visibility_off' : 'visibility'} size={20} color={hidden ? colors.outline : colors.primary} onPress={() => update((x) => { x.hidden = hidden ? x.hidden.filter((h) => h !== l.id) : [...x.hidden, l.id]; })} />
                <IconBtn name={locked ? 'lock' : 'lock_open'} size={20} color={locked ? colors.secondary : colors.outline} onPress={() => update((x) => { x.locked = locked ? x.locked.filter((h) => h !== l.id) : [...x.locked, l.id]; })} />
              </View>
            );
          })}
        </View>

        </View>
      )}
      {tab === 'trims' && (
        <View>
        <Pressable onPress={() => router.push('/studio/motifs')} style={st.motifCard}>
          <Icon name="brush" size={22} color={colors.secondary} />
          <View style={{ flex: 1 }}>
            <T color={colors.onSurface} v="titleSm">Small Designs (Motifs) • {d.motifs.length} layers</T>
            <T v="bodySm" color={colors.onSurfaceVariant}>Add buttis, paisley, lotus, peacock on skirt, blouse or dupatta</T>
          </View>
          <Icon name="chevron_right" color={colors.secondary} />
        </Pressable>

        <Row style={{ justifyContent: 'space-between', marginTop: 24 }}>
          <Row gap={8}><View style={[st.num, { backgroundColor: colors.gold }]}><T v="labelMd" color="#fff">3</T></View><T color={colors.onSurface} v="headlineSm">Trims & Surface</T></Row>
          <T v="labelLg" color={colors.primary}>Library ({TRIMS.length})</T>
        </Row>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 12 }}>
          {TRIMS.map((tr) => {
            const on = d.trims.includes(tr.id);
            return (
              <Pressable key={tr.id} onPress={() => update((x) => { x.trims = on ? x.trims.filter((t) => t !== tr.id) : [...x.trims, tr.id]; if (!on && tr.id === 'zari') x.fabrics.skirt.zari = tr.color; })} style={{ alignItems: 'center', width: 84 }}>
                <View style={[st.swatch, { backgroundColor: tr.color }, on && { borderColor: colors.primary, borderWidth: 2.5 }]}>
                  {on ? <View style={st.swCheck}><Icon name="check" size={12} color="#fff" /></View> : null}
                </View>
                <T color={colors.onSurface} v="labelMd" style={{ marginTop: 4 }}>{tr.name}</T>
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={st.box}>
          <LabeledSlider label="Embellishment Density" value={d.fabrics.skirt.embellishDensity} display={`${d.fabrics.skirt.embellishDensity}%`} min={0} max={100} onChange={(v) => update((x) => { x.fabrics.skirt.embellishDensity = v; }, false)} />
          <Row gap={10}>
            <Pressable style={st.mini} onPress={() => setScale((s) => (s >= 2 ? 0.75 : +(s + 0.25).toFixed(2)))}><T v="labelMd" color={colors.onSurfaceVariant}>Scale Ratio</T><Num v="labelLg">{scale}x</Num></Pressable>
            <Pressable style={st.mini} onPress={() => setNormal((n) => (n >= 1.5 ? 0.25 : +(n + 0.15).toFixed(2)))}><T v="labelMd" color={colors.onSurfaceVariant}>Z-Normal Map</T><Num v="labelLg">{normal} mm</Num></Pressable>
          </Row>
        </View>

        </View>
      )}
      {tab === 'acc' && (
          <View style={st.panel}>
            <T color={colors.onSurface} v="titleSm" style={{ marginBottom: 8 }}>Jewellery & accessories</T>
            <AccessoryPanel design={d} onChange={(list) => {
              if (d.locked.includes('accessories')) { toast('Accessories are locked — unlock the layer below to edit them'); return; }
              update((x) => { x.accessories = list; });
            }} />
          </View>
      )}
      {tab === 'fit' && (
        <View>
        <View style={st.ai}>
          <Row gap={10} style={{ alignItems: 'flex-start' }}>
            <View style={st.aiIcon}><Icon name="auto_awesome" size={20} color="#fff" /></View>
            <View style={{ flex: 1 }}>
              <Row gap={6}><T color={colors.onSurface} v="titleSm">AI Drape Optimization</T><Tag label={worst.fixEase ? 'Suggested' : 'All good'} color={worst.fixEase ? colors.secondary : colors.primary} bg={worst.fixEase ? colors.secondaryContainer : colors.primarySoft} /></Row>
              <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 4 }}>
                {worst.fixEase
                  ? `${worst.label} is at ${worst.kpa} kPa. Add +${worst.fixEase} cm ease to smooth the fabric and remove pulling.`
                  : `All fit points are within the comfort band (max ${worst.kpa} kPa). Drape looks balanced.`}
              </T>
              {worst.fixEase ? (
                <Button
                  title="Apply AI Relaxation"
                  iconRight="arrow_forward"
                  small
                  kind="dark"
                  style={{ alignSelf: 'flex-start', marginTop: 10 }}
                  onPress={() => { update((x) => { if (worst.id === 'armhole') x.pattern.armholeEase = +(x.pattern.armholeEase + worst.fixEase).toFixed(1); else x.pattern.ease = +(x.pattern.ease + worst.fixEase / 2).toFixed(1); }); toast('Ease applied & synced to 2D pattern'); }}
                />
              ) : null}
            </View>
          </Row>
        </View>
          <Button title="Open fit & strain map" icon="heat_pump" small kind="tonal" style={{ alignSelf: 'flex-start', marginTop: 12 }} onPress={() => router.push('/studio/strain')} />
        </View>
      )}
      {tab === 'ai' && (
        <View>
        <View style={[st.panel, { marginTop: 16 }]}>
          <T color={colors.onSurface} v="titleSm" style={{ marginBottom: 6 }}>Describe a look</T>
          <AssistantPanel />
        </View>
        </View>
      )}
      {tab === 'versions' && (
        <View>
        <View style={[st.panel, { marginTop: 16 }]}>
          <T color={colors.onSurface} v="titleSm" style={{ marginBottom: 6 }}>Versions & project file</T>
          <VersionPanel design={d} />
        </View>
        </View>
      )}
      {tab === 'tools' && (
        <>
        {GROUPS.map((g) => (
          <View key={g.title} style={st.panel}>
            <T color={colors.onSurface} v="titleSm">{g.title}</T>
            <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginBottom: 8 }}>{g.sub}</T>
            {g.tools.map((t) => (
              <Pressable key={t.href} onPress={() => router.push(t.href as never)} style={st.toolRow} accessibilityRole="link">
                <View style={st.toolIcon}><Icon name={t.icon} size={18} color={colors.primary} /></View>
                <View style={{ flex: 1 }}>
                  <T color={colors.onSurface} v="labelLg" numberOfLines={1}>{t.title}</T>
                  <T v="bodySm" color={colors.onSurfaceVariant} numberOfLines={1}>{t.sub}</T>
                </View>
                <Icon name="chevron_right" size={18} color={colors.outline} />
              </Pressable>
            ))}
          </View>
        ))}
        </>
      )}
    </View>
  );

  return (
    <Screen
      pad={false}
      maxW={wide ? 1680 : undefined}
      header={
        <View style={st.header}>
          <Row gap={4}>
            <IconBtn name="arrow_back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/design'))} />
            <View style={{ flex: 1 }}>
              <Row gap={6}>
                <T color={colors.onSurface} v="titleLg" numberOfLines={1} style={{ flexShrink: 1 }}>{d.name}</T>
              </Row>
              <T v="labelSm" color={colors.onSurfaceVariant}>{lastSaved ? `Saved ${new Date(lastSaved).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}` : 'Autosave on'}</T>
            </View>
            <IconBtn name="undo" onPress={undo} />
            <IconBtn name="redo" onPress={redo} />
            <Button title="Export" icon="ios_share" small onPress={() => guard('creator') && setExportOpen(true)} />
          </Row>
          <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
            <Row gap={6}>
              <View style={[st.dot, { backgroundColor: colors.primary }]} />
              <T color={colors.onSurface} v="titleSm">{d.type === 'gown' ? 'Gown' : 'Bridal Lehenga'}</T>
              <Tag label={`${d.pattern.kaliCount}-Panel`} />
            </Row>
            <Row gap={4}><T v="labelMd" color={colors.primary}>CAD Sync</T><Icon name="sync" size={16} color={colors.primary} /></Row>
          </Row>
        </View>
      }
      footer={
        <View style={{ gap: 8, marginHorizontal: -16 }}>
          <Row gap={10} style={{ paddingHorizontal: 16 }}>
            <Button title="Fit Heatmap" icon="heat_pump" kind="tonal" style={{ flex: 1 }} onPress={() => router.push('/studio/strain')} />
            <Button title="Tech Pack" icon="ios_share" style={{ flex: 1 }} onPress={() => guard('creator') && router.push('/boutique/techpack')} />
          </Row>
          <StudioNav />
        </View>
      }
    >
      <ExportSheet open={exportOpen} onClose={() => setExportOpen(false)} design={d} onTechPack={() => router.push('/boutique/techpack')} />
      {wide ? (
        <Row gap={0} style={{ alignItems: 'flex-start' }}>
          <View style={st.rail}>
            {TABS.map((t) => (
              <Pressable key={t.k} onPress={() => setTab(t.k)} style={[st.railItem, tab === t.k && st.railOn]} accessibilityRole="tab" accessibilityState={{ selected: tab === t.k }} accessibilityLabel={t.l}>
                <Icon name={t.i} size={20} color={tab === t.k ? colors.white : colors.onSurfaceVariant} />
                <T v="labelSm" color={tab === t.k ? colors.white : colors.onSurfaceVariant} numberOfLines={1}>{t.l}</T>
              </Pressable>
            ))}
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 10 }}>
        {[
          { k: '3d', l: '3D View', i: 'view_in_ar' },
          { k: '2d', l: '2D Pattern', i: 'straighten' },
          { k: 'split', l: 'Split View', i: 'splitscreen' },
          { k: 'stress', l: 'Stress Mesh', i: 'thermostat' },
        ].map((x) => (
          <Pressable key={x.k} onPress={() => setMode(x.k as Mode)} style={[st.modeBtn, mode === x.k && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
            <Icon name={x.i} size={18} color={mode === x.k ? colors.white : colors.onSurface} />
            <T v="labelLg" color={mode === x.k ? colors.white : colors.onSurface}>{x.l}</T>
          </Pressable>
        ))}
        <Pressable onPress={() => router.push('/studio/fabric')} style={st.modeBtn}>
          <Icon name="texture" size={18} /><T color={colors.onSurface} v="labelLg">UV / Fabric</T>
        </Pressable>
      </ScrollView>

      {mode === '3d' && viewport(vpH)}
      {mode === 'stress' && viewport(vpH, true)}
      {mode === '2d' && (
        <View style={{ marginHorizontal: 16, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.ghost }}>
          <PatternCanvas part="skirt" tool="select" zoom={1} layers={{ pattern: true, stitching: true, measurements: true, fabric: true }} height={vpH} />
        </View>
      )}
      {mode === 'split' && (
        <View style={{ flexDirection: width > 700 ? 'row' : 'column' }}>
          <View style={{ flex: 1, margin: 8, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.ghost }}>
            <PatternCanvas part="front" tool="select" zoom={1} layers={{ pattern: true, stitching: true, measurements: false, fabric: true }} height={280} />
          </View>
          <View style={{ flex: 1 }}>{viewport(380)}</View>
        </View>
      )}

          </View>
          <View style={[st.inspector, { maxHeight: vpH + 60 }]}>
            <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
              <T v="eyebrow" color={colors.secondary}>{TABS.find((t) => t.k === tab)?.l}</T>
              {panel}
            </ScrollView>
          </View>
        </Row>
      ) : (
        <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 10 }}>
        {[
          { k: '3d', l: '3D View', i: 'view_in_ar' },
          { k: '2d', l: '2D Pattern', i: 'straighten' },
          { k: 'split', l: 'Split View', i: 'splitscreen' },
          { k: 'stress', l: 'Stress Mesh', i: 'thermostat' },
        ].map((x) => (
          <Pressable key={x.k} onPress={() => setMode(x.k as Mode)} style={[st.modeBtn, mode === x.k && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
            <Icon name={x.i} size={18} color={mode === x.k ? colors.white : colors.onSurface} />
            <T v="labelLg" color={mode === x.k ? colors.white : colors.onSurface}>{x.l}</T>
          </Pressable>
        ))}
        <Pressable onPress={() => router.push('/studio/fabric')} style={st.modeBtn}>
          <Icon name="texture" size={18} /><T color={colors.onSurface} v="labelLg">UV / Fabric</T>
        </Pressable>
      </ScrollView>

      {mode === '3d' && viewport(vpH)}
      {mode === 'stress' && viewport(vpH, true)}
      {mode === '2d' && (
        <View style={{ marginHorizontal: 16, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.ghost }}>
          <PatternCanvas part="skirt" tool="select" zoom={1} layers={{ pattern: true, stitching: true, measurements: true, fabric: true }} height={vpH} />
        </View>
      )}
      {mode === 'split' && (
        <View style={{ flexDirection: width > 700 ? 'row' : 'column' }}>
          <View style={{ flex: 1, margin: 8, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.ghost }}>
            <PatternCanvas part="front" tool="select" zoom={1} layers={{ pattern: true, stitching: true, measurements: false, fabric: true }} height={280} />
          </View>
          <View style={{ flex: 1 }}>{viewport(380)}</View>
        </View>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.tabs}>
        {TABS.map((t) => (
          <Pressable key={t.k} onPress={() => setTab(t.k)} style={[st.tab, tab === t.k && st.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: tab === t.k }}>
            <Icon name={t.i} size={16} color={tab === t.k ? colors.white : colors.onSurfaceVariant} />
            <T v="labelMd" color={tab === t.k ? colors.white : colors.onSurface}>{t.l}</T>
          </Pressable>
        ))}
      </ScrollView>
          <View style={{ paddingHorizontal: 16 }}>{panel}</View>
        </>
      )}
    </Screen>
  );
}

const st = StyleSheet.create({
  header: { paddingHorizontal: 8, paddingVertical: 6, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.ghost },
  dot: { width: 8, height: 8, borderRadius: 4 },
  modeBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.base, borderWidth: 1, borderColor: colors.ghost, backgroundColor: colors.surfaceLowest },
  hud: { position: 'absolute', top: 10, alignSelf: 'center', backgroundColor: 'rgba(255,255,255,0.92)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.base },
  palette: { position: 'absolute', left: 10, top: 50, backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: radius.lg, padding: 4, gap: 2, ...shadow },
  views: { position: 'absolute', right: 10, top: 50, backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: radius.lg, padding: 4, gap: 2, ...shadow },
  viewBtn: { width: 52, height: 38, borderRadius: radius.base, alignItems: 'center', justifyContent: 'center' },
  timeline: { position: 'absolute', left: 10, right: 10, bottom: 10, backgroundColor: 'rgba(255,255,255,0.96)', borderRadius: radius.lg, paddingHorizontal: 10, paddingTop: 8, ...shadow },
  wind: { backgroundColor: colors.primarySoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.base },
  motion: { backgroundColor: colors.surfaceContainer, borderRadius: radius.base, padding: 2, flexDirection: 'row' },
  panel: { backgroundColor: colors.surfaceLowest, borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.ghost, marginTop: 16 },
  seqBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: colors.primary, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  motionBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.base },
  num: { width: 26, height: 26, borderRadius: 6, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  layer: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surfaceLowest, borderRadius: radius.lg, padding: 10, borderWidth: 1, borderColor: colors.ghost },
  layerIcon: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 80, height: 80, borderRadius: radius.md, borderWidth: 1, borderColor: colors.ghost },
  swCheck: { position: 'absolute', right: 4, top: 4, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  box: { backgroundColor: colors.surfaceLowest, borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.ghost },
  mini: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', backgroundColor: colors.surfaceLow, borderRadius: radius.base, padding: 10 },
  motifCard: { marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.goldSoft, borderRadius: radius.lg, padding: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  lookBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 8, borderRadius: radius.base, borderWidth: 1, borderColor: colors.ghost, backgroundColor: colors.surfaceLowest },
  lookOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  lookSw: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: colors.ghost },
  tabs: { gap: 6, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 2 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.surfaceContainer },
  tabOn: { backgroundColor: colors.primary },
  rail: { width: 84, paddingVertical: 10, paddingHorizontal: 6, gap: 4, borderRightWidth: 1, borderRightColor: colors.ghost, backgroundColor: colors.surface, alignSelf: 'stretch' },
  railItem: { alignItems: 'center', gap: 3, paddingVertical: 9, borderRadius: radius.md },
  railOn: { backgroundColor: colors.primary },
  inspector: { width: 380, padding: 16, borderLeftWidth: 1, borderLeftColor: colors.ghost, backgroundColor: colors.surfaceLow, alignSelf: 'stretch' },
  toolRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  toolIcon: { width: 34, height: 34, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  ai: { marginTop: 16, backgroundColor: colors.goldSoft, borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.secondaryContainer },
  aiIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: colors.secondary, alignItems: 'center', justifyContent: 'center' },
});
