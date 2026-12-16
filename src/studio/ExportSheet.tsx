/**
 * Export sheet: every format listed here produces a real, valid file. Formats that are not built yet are
 * shown as unavailable instead of producing an empty or fake file.
 */
import React, { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { radius } from '@/theme';
import { colors } from '@/studio/atelier';
import { Icon } from '@/components/Icon';
import { Row, Segmented, T, toast } from '@/components/ui';
import { gradedRun, type Design } from './model';
import { patternSheet, toDXF, toPDF, toSVG } from './export/pattern';
import { toAAMA } from './export/aama';
import { toGLB, toOBJ } from './export/mesh';
import { toFBX } from './export/fbx';
import { liveMeshes, liveSnapshot } from './export/live';
import { safeName, saveFile } from './saveFile';
import { canDownload } from '@/services/paidGate';
import { utf8, zipFiles } from './export/bytes';

type Item = { id: string; icon: string; title: string; sub: string; run?: () => Promise<void>; unavailable?: string };

export default function ExportSheet({ open, onClose, design, onTechPack }: { open: boolean; onClose: () => void; design: Design; onTechPack?: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [seam, setSeam] = useState<'1' | '1.5' | '2'>('1.5');
  const base = safeName(design.name);

  const three: Item[] = [
    { id: 'glb', icon: 'view_in_ar', title: 'GLB (glTF 2.0)', sub: 'Simulated garment with its fabric textures, for Blender, web 3D, AR viewers', run: async () => saveFile(`${base}.glb`, toGLB(liveMeshes(false), design.name), 'model/gltf-binary') },
    { id: 'glb-av', icon: 'accessibility_new', title: 'GLB with avatar', sub: 'Garment plus the body it was fitted to', run: async () => saveFile(`${base}-with-avatar.glb`, toGLB(liveMeshes(true), design.name), 'model/gltf-binary') },
    {
      id: 'obj', icon: 'deployed_code', title: 'OBJ + MTL', sub: 'Universal mesh: a .zip with the geometry, materials and texture images',
      run: async () => {
        const { obj, mtl, textures } = toOBJ(liveMeshes(false), `${base}.mtl`);
        await saveFile(`${base}-obj.zip`, zipFiles([{ name: `${base}.obj`, data: utf8(obj) }, { name: `${base}.mtl`, data: utf8(mtl) }, ...textures.map((t) => ({ name: t.name, data: t.png }))]), 'application/zip');
      },
    },
    { id: 'png', icon: 'image', title: 'PNG render', sub: 'The 3D view as it is now', run: async () => saveFile(`${base}.png`, { base64: await liveSnapshot('png') }, 'image/png') },
    { id: 'jpg', icon: 'photo', title: 'JPG render', sub: 'Smaller image for sharing', run: async () => saveFile(`${base}.jpg`, { base64: await liveSnapshot('jpeg') }, 'image/jpeg') },
    { id: 'fbx', icon: 'deployed_code_update', title: 'FBX (binary 7.4)', sub: 'For Maya, 3ds Max, Unity, Unreal; fabric colours (use GLB or OBJ for the printed textures)', run: async () => saveFile(`${base}.fbx`, toFBX(liveMeshes(false), 'Dressmate Studio'), 'application/octet-stream') },
  ];
  const sheet = () => patternSheet(design, Number(seam));
  const flat: Item[] = [
    { id: 'svg', icon: 'polyline', title: 'SVG pattern', sub: 'True scale in cm, cut + sew lines, grain lines, labels', run: async () => saveFile(`${base}-pattern.svg`, toSVG(sheet(), design.name), 'image/svg+xml') },
    { id: 'dxf', icon: 'architecture', title: 'DXF pattern (R12, mm)', sub: 'For CAD, plotters, laser cutters and pattern software', run: async () => saveFile(`${base}-pattern.dxf`, toDXF(sheet()), 'application/dxf') },
    { id: 'aama', icon: 'factory', title: 'AAMA DXF for factories (mm)', sub: 'ASTM D6673 blocks with cut, sew, grain, notches and piece labels: opens in Gerber, Lectra, Optitex and TUKAcad', run: async () => saveFile(`${base}-aama.dxf`, toAAMA(sheet(), { style: design.name, size: gradedRun(design).find((g) => g.steps === 0)?.size ?? 'M' }), 'application/dxf') },
    { id: 'gaama', icon: 'factory', title: 'AAMA DXF, all sizes (XS–XXL)', sub: 'One block per piece per size, for grading and marker making in factory software', run: async () => saveFile(`${base}-aama-graded.dxf`, toAAMA(patternSheet(design, Number(seam), 150, true), { style: design.name, size: 'M', graded: true }), 'application/dxf') },
    { id: 'gsvg', icon: 'stacked_line_chart', title: 'Graded nest SVG (XS–XXL)', sub: 'Every size nested on each piece, aligned at the centre top', run: async () => saveFile(`${base}-graded.svg`, toSVG(patternSheet(design, Number(seam), 150, true), `${design.name} graded`), 'image/svg+xml') },
    { id: 'gdxf', icon: 'stacked_line_chart', title: 'Graded nest DXF (XS–XXL)', sub: 'One layer per size (SIZE_XS … SIZE_XXL) for CAD and plotters', run: async () => saveFile(`${base}-graded.dxf`, toDXF(patternSheet(design, Number(seam), 150, true)), 'application/dxf') },
    { id: 'pdf', icon: 'picture_as_pdf', title: 'PDF pattern (1:1)', sub: 'One plotter sheet with a 10 cm test square', run: async () => saveFile(`${base}-pattern.pdf`, toPDF(sheet(), design.name), 'application/pdf') },
  ];

  const go = async (it: Item) => {
    if (it.unavailable) { toast(it.unavailable); return; }
    if (!it.run || busy) return;
    if ((it.id === 'png' || it.id === 'jpg') && !canDownload()) return;
    setBusy(it.id);
    try {
      await it.run();
      if (it.id !== 'tp') toast(`${it.title} exported`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Export failed');
    } finally {
      setBusy(null);
    }
  };

  const row = (it: Item) => (
    <Pressable key={it.id} onPress={() => go(it)} style={[st.row, it.unavailable && { opacity: 0.55 }]} accessibilityRole="button" accessibilityLabel={`Export ${it.title}`} accessibilityState={{ disabled: !!it.unavailable, busy: busy === it.id }}>
      <View style={st.ic}><Icon name={it.icon} size={20} color={colors.primary} /></View>
      <View style={{ flex: 1 }}>
        <T color={colors.onSurface} v="titleSm">{it.title}</T>
        <T v="bodySm" color={colors.onSurfaceVariant}>{it.unavailable ?? it.sub}</T>
      </View>
      {busy === it.id ? <ActivityIndicator color={colors.primary} /> : <Icon name={it.unavailable ? 'info' : 'download'} size={20} color={colors.outline} />}
    </Pressable>
  );

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={st.back} onPress={onClose} accessibilityLabel="Close export" />
      <View style={st.sheet}>
        <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
          <T color={colors.onSurface} v="titleLg">Export</T>
          <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close"><Icon name="close" size={22} /></Pressable>
        </Row>
        <ScrollView style={{ maxHeight: 560 }} contentContainerStyle={{ gap: 8, paddingBottom: 16 }}>
          <T v="labelLg" color={colors.onSurfaceVariant}>3D GARMENT</T>
          {three.map(row)}
          <T v="labelLg" color={colors.onSurfaceVariant} style={{ marginTop: 8 }}>2D PATTERN</T>
          <Row gap={8}>
            <T color={colors.onSurface} v="bodySm">Seam allowance</T>
            <Segmented small style={{ flex: 1 }} value={seam} onChange={setSeam} items={[{ key: '1', label: '1 cm' }, { key: '1.5', label: '1.5 cm' }, { key: '2', label: '2 cm' }]} />
          </Row>
          {flat.map(row)}
          {onTechPack && row({ id: 'tp', icon: 'description', title: 'Tech pack', sub: 'Measurements, fabrics and pieces for your tailor', run: async () => { onClose(); onTechPack(); } })}
        </ScrollView>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  back: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, width: '100%', maxWidth: 640, alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surfaceLowest, borderRadius: radius.lg, padding: 12, borderWidth: 1, borderColor: colors.ghost },
  ic: { width: 38, height: 38, borderRadius: 10, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});
