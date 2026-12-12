import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, gradients, radius, shadow } from '@/theme';
import { BackHeader, IconBtn, Row, Screen, T, Tag, toast } from '@/components/ui';
import { shareUrl } from '@/studio/share';
import { Icon } from '@/components/Icon';
import { useApp } from '@/store/useApp';

type Tool = { icon: string; title: string; sub: string; href: string; badge?: string };
const GROUPS: { title: string; sub: string; tools: Tool[] }[] = [
  {
    title: 'Pattern & CAD', sub: '2D pattern making, grading and embellishment',
    tools: [
      { icon: 'architecture', title: 'Pattern editor', sub: 'mm-precise pieces, darts, pleats, seam allowance, grading', href: '/studio/pattern' },
      { icon: 'polyline', title: 'Pattern CAD', sub: 'Draw your own pieces: points, curves, notches, lines, sewing with length check', href: '/studio/cad', badge: 'New' },
      { icon: 'add_a_photo', title: 'Photo to pattern', sub: 'Dress photo → skirt shape, panels, lengths and colours', href: '/studio/photo?mode=pattern', badge: 'New' },
      { icon: 'draw', title: '2D sketch studio', sub: 'Draw on a figure, style every component', href: '/studio/sketch' },
      { icon: 'brush', title: 'Motifs & embroidery', sub: 'Zari, sequin, mirror, resham, prints, hand-placed buttis', href: '/studio/motifs' },
      { icon: 'collections', title: 'Heritage library', sub: 'Traditional borders and motifs to place on any part', href: '/studio/heritage' },
    ],
  },
  {
    title: '3D simulation', sub: 'Cloth physics, avatars and materials',
    tools: [
      { icon: 'dashboard_customize', title: 'Production workspace', sub: 'All production tools side by side, with live seam/fit stats', href: '/studio/workspace' },
      { icon: 'view_in_ar', title: '3D drape studio', sub: 'Live cloth sim, motion timeline, layers, exports', href: '/studio/drape' },
      { icon: 'accessibility_new', title: 'Avatar', sub: 'Measurements, body shapes, skin, pose', href: '/studio/avatar' },
      { icon: 'texture', title: 'Fabric lab', sub: '20 physical fabrics: gsm, stretch, bending, sheen', href: '/studio/fabric' },
      { icon: 'document_scanner', title: 'Fabric scan', sub: 'Photo of a real swatch → fabric, print and real weave relief in 3D', href: '/studio/fabricscan', badge: 'New' },
      { icon: 'accessibility_new', title: 'Body from photo', sub: 'Front and side photo + height → avatar measurements', href: '/studio/photo?mode=body', badge: 'New' },
    ],
  },
  {
    title: 'Fit & production', sub: 'Fit sessions, size runs and factory documents',
    tools: [
      { icon: 'thermostat', title: 'Fit & strain map', sub: 'Pressure and strain heatmap in motion', href: '/studio/strain' },
      { icon: 'straighten', title: '3D tape measure', sub: 'Girths on the draped garment and body, ease, length', href: '/studio/measure', badge: 'New' },
      { icon: 'linear_scale', title: 'Construction', sub: 'Topstitch, piping, metal or invisible zip, hooks — in 3D and the tech pack', href: '/studio/construction', badge: 'New' },
      { icon: 'directions_walk', title: 'Pose studio', sub: 'Pose library and keyframe timeline; the cloth follows every move', href: '/studio/pose', badge: 'New' },
      { icon: 'rule', title: 'Seam check', sub: 'Every sewn pair measured along the curve', href: '/studio/workspace?panel=seams' },
      { icon: 'accessibility', title: 'Fit zones & size chart', sub: 'Ease by body zone, chart size for the body', href: '/studio/workspace?panel=fit' },
      { icon: 'content_cut', title: 'Marker making', sub: 'Nest all sizes on the roll, fabric use and cost', href: '/studio/workspace?panel=marker' },
      { icon: 'straighten', title: 'Size run fit', sub: 'Every size on any body, ease per point, best size', href: '/studio/sizerun', badge: 'New' },
      { icon: 'assignment', title: 'Tech pack', sub: 'Points of measure, BOM, fabric metres, cost, PDF/CSV', href: '/studio/techpack', badge: 'New' },
    ],
  },
  {
    title: 'Presentation', sub: 'Colour stories and studio-quality images',
    tools: [
      { icon: 'palette', title: 'Colorways & print placement', sub: 'Colour stories, harmonies, festive sets; scale, turn and move prints', href: '/studio/colorways', badge: 'New' },
      { icon: 'camera', title: 'Render studio', sub: 'Lighting rigs, camera shots, turntable, stills, photoreal', href: '/studio/render', badge: 'New' },
    ],
  },
  {
    title: 'AI & try-on', sub: 'Engines that run on the server',
    tools: [
      { icon: 'auto_fix_high', title: 'Make it real', sub: 'Sketch → realistic garment photo', href: '/studio/generate' },
      { icon: 'checkroom', title: 'Wear my design', sub: 'Try your design on your photo', href: '/studio/wear' },
      { icon: 'science', title: 'AI lab', sub: 'AI prints, scene renders, cut-outs, photo → 3D, AI designer', href: '/studio/workspace?panel=ai' },
      { icon: 'hub', title: 'API connections', sub: 'Which engines are live and what switches them on', href: '/studio/connections', badge: 'New' },
    ],
  },
];

/** Pro Studio — the whole professional toolset in one workspace. */
export default function ProStudio() {
  const d = useApp((s) => s.activeDesign());
  return (
    <Screen header={<BackHeader title="Pro Studio" sub={`Working on: ${d.name}`} right={<IconBtn name="share" onPress={async () => {
      try {
        const origin = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : 'https://aura-fashion-hazel.vercel.app';
        const url = shareUrl(origin, d);
        await Clipboard.setStringAsync(url);
        toast('3D view link copied. Anyone with the link can view this design.');
      } catch (e) { toast(e instanceof Error ? e.message : 'Could not make a link'); }
    }} />} />}>
      <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.hero}>
        <T v="eyebrow" color={colors.goldLight}>Professional workspace</T>
        <T style={{ fontFamily: fonts.serif, fontSize: 28, lineHeight: 32, color: '#fff', marginTop: 6 }}>Pattern to production, in one place</T>
        <T v="bodySm" color="rgba(255,255,255,0.8)" style={{ marginTop: 6 }}>Every tool edits the same garment, so a change in the pattern shows in 3D, the fit report, the colorways and the tech pack.</T>
      </LinearGradient>
      {GROUPS.map((g) => (
        <View key={g.title} style={{ marginTop: 20 }}>
          <T v="titleLg">{g.title}</T>
          <T v="bodySm" color={colors.onSurfaceVariant}>{g.sub}</T>
          <View style={st.grid}>
            {g.tools.map((t) => (
              <Pressable key={t.href} style={st.tool} onPress={() => router.push(t.href as never)} accessibilityRole="button" accessibilityLabel={t.title}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={st.ic}><Icon name={t.icon} size={20} color={colors.goldLight} /></View>
                  {t.badge ? <Tag label={t.badge} color="#fff" bg={colors.primary} /> : null}
                </Row>
                <T v="titleSm" style={{ marginTop: 10 }}>{t.title}</T>
                <T v="bodySm" color={colors.onSurfaceVariant} numberOfLines={3}>{t.sub}</T>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { marginTop: 8, borderRadius: radius.xl, padding: 20, ...shadow },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 },
  tool: { width: '47%', flexGrow: 1, minWidth: 150, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: colors.surfaceLowest },
  ic: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
