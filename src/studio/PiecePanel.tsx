/**
 * Right-hand panel of the pattern window: list of pieces, and the editor for the selected piece
 * (colour, print, fabric, shape, style, rotate / hide / clear lines). Shape and style edits flow
 * into the 2D sketch and the 3D avatar; looks can apply to one piece or to the whole part.
 */
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { radius } from '@/theme';
import { colors } from '@/studio/atelier';
import { Icon } from '@/components/Icon';
import { LabeledSlider, Row, T } from '@/components/ui';
import { Chip } from './AtelierChip';
import { OPTIONS, PALETTE, pretty } from '@/sketch/garment';
import type { GarmentSpec, PartLook, PatternAdj, PiecePlace } from '@/sketch/types';
import type { Body } from './model';
import { editPattern, pieceLook, usePatternModel } from './PatternEditor';
import type { PatternPiece } from './patternPieces';

const PART_NAME: Record<string, string> = { top: 'bodice', sleeves: 'sleeve', collar: 'neck & collar', bottom: 'skirt / trouser', dupatta: 'dupatta', border: 'border' };

export default function PiecePanel({ spec, sex, skin, body, selected, onSelect }: {
  spec: GarmentSpec; sex: 'f' | 'm'; skin: string; body: Partial<Body>; selected: string | null; onSelect: (id: string | null) => void;
}) {
  const { design, pieces, placed, length, width } = usePatternModel(spec, sex, skin, body);
  const [scope, setScope] = useState<'part' | 'piece'>('part');
  const piece = pieces.find((p) => p.id === selected) ?? null;

  const setAdj = (patch: PatternAdj) => editPattern((g) => { g.patternAdj = { ...(g.patternAdj ?? {}), ...patch }; });
  const setSpec = (patch: Partial<GarmentSpec>) => editPattern((g) => { Object.assign(g, patch); });
  const setLook = (p: PatternPiece, patch: Partial<PartLook>) =>
    editPattern((g) => {
      if (scope === 'piece') g.pieceLooks = { ...(g.pieceLooks ?? {}), [p.id]: { ...(g.pieceLooks?.[p.id] ?? {}), ...patch } };
      else {
        g.looks = { ...(g.looks ?? {}), [p.part]: { ...(g.looks?.[p.part] ?? {}), ...patch } };
        // a part-wide change replaces per-piece overrides of the same field
        if (g.pieceLooks) for (const id of Object.keys(g.pieceLooks)) {
          if (pieces.find((x) => x.id === id)?.part === p.part) { const o = { ...g.pieceLooks[id] }; for (const k of Object.keys(patch)) delete (o as Record<string, unknown>)[k]; g.pieceLooks[id] = o; }
        }
      }
    });

  const swatches = (cur: string, onPick: (c: string) => void) => (
    <View style={st.swatches}>
      {PALETTE.map((c) => (
        <Pressable key={c} onPress={() => onPick(c)} style={[st.swatch, { backgroundColor: c }, cur.toLowerCase() === c.toLowerCase() && st.swatchOn]} accessibilityLabel={`Colour ${c}`} />
      ))}
    </View>
  );
  const chips = (label: string, opts: readonly string[], cur: string | undefined, onPick: (o: string) => void) => (
    <View style={{ marginBottom: 12 }}>
      <T v="labelMd" color={colors.onSurfaceVariant} style={st.label}>{label}</T>
      <View style={st.wrap}>
        {opts.map((o) => <Chip key={o} label={pretty(o)} active={cur === o} onPress={() => onPick(o)} />)}
      </View>
    </View>
  );

  /* ---------------- piece list */
  if (!piece) {
    const groups = [...new Set(pieces.map((p) => p.group))];
    const hidden = spec.pieceHidden ?? [];
    return (
      <View>
        <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginBottom: 10 }}>
          Every piece of the garment, as a tailor cuts it. Tap a piece here or on the sheet to design it separately.
        </T>
        <View style={st.stat}>
          <T color={colors.onSurface} v="labelLg">{pieces.length} pieces · {(length / 100).toFixed(2)} m of fabric</T>
          <T v="bodySm" color={colors.onSurfaceVariant}>at {width} cm fabric width</T>
        </View>
        <T v="labelMd" color={colors.onSurfaceVariant} style={st.label}>Fabric width</T>
        <Row gap={8} style={{ marginBottom: 14 }}>
          {[110, 140, 150].map((w) => <Chip key={w} label={`${w} cm`} active={width === w} onPress={() => setSpec({ fabricWidth: w, piecePlace: undefined })} />)}
        </Row>
        {groups.map((gname) => (
          <View key={gname} style={{ marginBottom: 10 }}>
            <T v="labelMd" color={colors.onSurfaceVariant} style={st.label}>{gname}</T>
            {pieces.filter((p) => p.group === gname).map((p) => (
              <Pressable key={p.id} onPress={() => onSelect(p.id)} style={st.row}>
                <View style={[st.dot, { backgroundColor: pieceLook(spec, design, p).colour }]} />
                <T color={colors.onSurface} v="bodyMd" style={{ flex: 1 }}>{p.label}</T>
                <T v="labelSm" color={colors.onSurfaceVariant}>{p.cut}</T>
                <Icon name="chevron_right" size={18} color={colors.onSurfaceVariant} />
              </Pressable>
            ))}
          </View>
        ))}
        {hidden.length > 0 && (
          <Pressable onPress={() => setSpec({ pieceHidden: [] })} style={st.link}>
            <Icon name="visibility" size={18} color={colors.primary} />
            <T v="labelLg" color={colors.primary}>Show {hidden.length} hidden piece{hidden.length > 1 ? 's' : ''}</T>
          </Pressable>
        )}
        <Pressable onPress={() => setSpec({ piecePlace: undefined })} style={st.link}>
          <Icon name="restart_alt" size={18} color={colors.primary} />
          <T v="labelLg" color={colors.primary}>Auto-arrange pieces</T>
        </Pressable>
      </View>
    );
  }

  /* ---------------- selected piece */
  const lk = pieceLook(spec, design, piece);
  const p = design.pattern;
  const lines = (spec.patternLines ?? []).filter((l) => l.piece === piece.id);
  const place = placed.find((x) => x.piece.id === piece.id);
  const sameKind = pieces.filter((x) => x.part === piece.part).length;

  const rotate = () => {
    if (!place) return;
    const base: Record<string, PiecePlace> = {};
    for (const q of placed) base[q.piece.id] = { x: q.x, y: q.y, r: q.r };
    base[piece.id] = { ...base[piece.id], r: (((place.r + 90) % 360) as PiecePlace['r']) };
    setSpec({ piecePlace: base });
  };

  return (
    <View>
      <Pressable onPress={() => onSelect(null)} style={[st.link, { paddingTop: 0 }]}>
        <Icon name="arrow_back" size={18} color={colors.primary} />
        <T v="labelLg" color={colors.primary}>All pieces</T>
      </Pressable>
      <View style={st.head}>
        <View style={[st.dot, { backgroundColor: lk.colour, width: 18, height: 18, borderRadius: 9 }]} />
        <View style={{ flex: 1 }}>
          <T color={colors.onSurface} v="titleSm">{piece.label}</T>
          <T v="bodySm" color={colors.onSurfaceVariant}>{piece.cut} · {Math.round(piece.w)} × {Math.round(piece.h)} cm</T>
        </View>
      </View>

      {sameKind > 1 && (
        <>
          <T v="labelMd" color={colors.onSurfaceVariant} style={st.label}>Apply colour & fabric to</T>
          <Row gap={8} style={{ marginBottom: 12 }}>
            <Chip label={`All ${PART_NAME[piece.part]} pieces`} active={scope === 'part'} onPress={() => setScope('part')} />
            <Chip label="This piece only" active={scope === 'piece'} onPress={() => setScope('piece')} />
          </Row>
        </>
      )}
      <T v="labelMd" color={colors.onSurfaceVariant} style={st.label}>Colour</T>
      {swatches(lk.colour, (c) => setLook(piece, { colour: c }))}
      {chips('Print', OPTIONS.pattern, lk.pattern, (o) => setLook(piece, { pattern: o as PartLook['pattern'] }))}
      {lk.pattern !== 'solid' && (
        <>
          <T v="labelMd" color={colors.onSurfaceVariant} style={st.label}>Print colour</T>
          {swatches(lk.accent, (c) => setLook(piece, { accent: c }))}
        </>
      )}
      {chips('Fabric', OPTIONS.fabric, lk.fabric, (o) => setLook(piece, { fabric: o as PartLook['fabric'] }))}

      <View style={st.divider} />
      <T color={colors.onSurface} v="labelLg" style={{ marginBottom: 10 }}>Shape & style</T>
      {(piece.kind === 'bodice' || piece.kind === 'back' || piece.kind === 'yoke') && (
        <>
          <LabeledSlider label="Bodice length" value={p.blouseLength} display={`${Math.round(p.blouseLength)} cm`} min={14} max={110} step={1} onChange={(n) => setAdj({ bodiceLen: n })} />
          <LabeledSlider label="Ease (looseness)" value={p.ease} display={`${p.ease.toFixed(1)} cm`} min={0} max={6} step={0.5} onChange={(n) => setAdj({ ease: n })} />
          {chips('Neckline', OPTIONS.neckline, spec.neckline, (o) => setSpec({ neckline: o as GarmentSpec['neckline'] }))}
        </>
      )}
      {(piece.kind === 'sleeve' || piece.kind === 'cuff') && (
        <>
          {chips('Sleeve style', OPTIONS.sleeve, spec.sleeve, (o) => setSpec({ sleeve: o as GarmentSpec['sleeve'], patternAdj: { ...(spec.patternAdj ?? {}), sleeveLen: undefined } }))}
          <LabeledSlider label="Sleeve length" value={p.sleeveLength} display={`${Math.round(p.sleeveLength)} cm`} min={3} max={65} step={1} onChange={(n) => setAdj({ sleeveLen: n })} />
        </>
      )}
      {(piece.kind === 'collar' || piece.kind === 'facing') && (
        <>
          {chips('Collar', OPTIONS.collar, spec.collar, (o) => setSpec({ collar: o as GarmentSpec['collar'] }))}
          {chips('Neckline', OPTIONS.neckline, spec.neckline, (o) => setSpec({ neckline: o as GarmentSpec['neckline'] }))}
        </>
      )}
      {(piece.kind === 'skirt' || piece.kind === 'tier' || (piece.kind === 'waistband' && piece.id === 'waistband')) && (
        <>
          {chips('Skirt shape', OPTIONS.skirt, spec.skirt, (o) => setSpec({ skirt: o as GarmentSpec['skirt'], patternAdj: { ...(spec.patternAdj ?? {}), flare: undefined, panels: undefined } }))}
          <LabeledSlider label="Skirt length" value={p.skirtLength} display={`${Math.round(p.skirtLength)} cm`} min={20} max={120} step={1} onChange={(n) => setAdj({ skirtLen: n })} />
          <LabeledSlider label="Flare (hem fullness)" value={p.flare} display={`${Math.round(p.flare * 100)}%`} min={0} max={1} step={0.05} onChange={(n) => setAdj({ flare: n })} />
          {spec.skirt !== 'tiered' && <LabeledSlider label="Number of panels (kalis)" value={p.kaliCount} display={`${p.kaliCount}`} min={4} max={16} step={1} onChange={(n) => setAdj({ panels: n })} />}
        </>
      )}
      {(piece.kind === 'pants' || piece.id === 'pant-waistband') && (
        <>
          {chips('Trouser style', OPTIONS.pants, spec.pants, (o) => setSpec({ pants: o as GarmentSpec['pants'] }))}
          <LabeledSlider label="Trouser length" value={spec.patternAdj?.pantsLen ?? Math.round(design.body.height * 0.6)} display={`${Math.round(spec.patternAdj?.pantsLen ?? design.body.height * 0.6)} cm`} min={40} max={120} step={1} onChange={(n) => setAdj({ pantsLen: n })} />
        </>
      )}
      {piece.kind === 'dupatta' && (
        <LabeledSlider label={piece.id === 'saree' ? 'Saree length' : 'Dupatta length'} value={p.dupattaLength} display={`${(p.dupattaLength / 100).toFixed(1)} m`} min={piece.id === 'saree' ? 450 : 150} max={piece.id === 'saree' ? 650 : 300} step={10} onChange={(n) => setAdj({ dupattaLen: n })} />
      )}
      {chips('Border', OPTIONS.border, spec.border, (o) => setSpec({ border: o as GarmentSpec['border'] }))}

      <View style={st.divider} />
      <T color={colors.onSurface} v="labelLg" style={{ marginBottom: 6 }}>Piece</T>
      <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginBottom: 8 }}>
        Use the pen, topstitch and fold tools on the sheet to draw design lines, stitching and pleats on this piece.
      </T>
      <Row gap={8} style={{ flexWrap: 'wrap', marginBottom: 8 }}>
        <Chip label="Rotate 90°" icon="rotate_right" onPress={rotate} />
        {lines.length > 0 && <Chip label={`Clear ${lines.length} line${lines.length > 1 ? 's' : ''}`} icon="layers_clear" onPress={() => editPattern((g) => { g.patternLines = (g.patternLines ?? []).filter((l) => l.piece !== piece.id); })} />}
        {spec.pieceLooks?.[piece.id] && <Chip label="Reset look" icon="restart_alt" onPress={() => editPattern((g) => { if (g.pieceLooks) delete g.pieceLooks[piece.id]; })} />}
        <Chip label="Hide piece" icon="visibility_off" onPress={() => { editPattern((g) => { g.pieceHidden = [...(g.pieceHidden ?? []), piece.id]; }); onSelect(null); }} />
      </Row>
    </View>
  );
}

const st = StyleSheet.create({
  label: { marginBottom: 6, letterSpacing: 0.6, textTransform: 'uppercase', fontSize: 10.5 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  swatch: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: '#00000022' },
  swatchOn: { borderWidth: 3, borderColor: colors.charcoal },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, paddingHorizontal: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.hairline, marginBottom: 6, backgroundColor: colors.surfaceLowest },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: '#00000022' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.lg, backgroundColor: colors.surfaceLow, marginBottom: 12 },
  stat: { padding: 12, borderRadius: radius.lg, backgroundColor: colors.primarySoft, marginBottom: 12 },
  divider: { height: 1, backgroundColor: colors.ghost, marginVertical: 12 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10 },
});
