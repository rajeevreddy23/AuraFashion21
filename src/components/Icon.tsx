import React from 'react';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleProp, TextStyle } from 'react-native';
import { colors } from '@/theme';

/**
 * Accepts Google "Material Symbols" names exactly as used in the Stitch HTML
 * (e.g. "arrow_back_ios_new", "view_in_ar") and maps them to vector icons.
 */
const ALIAS: Record<string, { set: 'mi' | 'mci'; name: string }> = {
  styler: { set: 'mci', name: 'hanger' },
  checkroom: { set: 'mi', name: 'checkroom' },
  heat_pump: { set: 'mci', name: 'thermometer-lines' },
  wb_iridescent: { set: 'mi', name: 'wb-iridescent' },
  model_training: { set: 'mi', name: 'model-training' },
  footprint: { set: 'mci', name: 'shoe-heel' },
  sync_saved_locally: { set: 'mi', name: 'sync' },
  arrow_selector_tool: { set: 'mci', name: 'cursor-default-outline' },
  // no 'AI sparkle' glyphs: they read as machine-made decoration
  sparkles: { set: 'mci', name: 'hanger' },
  magic_button: { set: 'mi', name: 'tune' },
  thermostat: { set: 'mi', name: 'thermostat' },
  diamond: { set: 'mci', name: 'diamond-stone' },
  lock_clock: { set: 'mci', name: 'lock-clock' },
  shield_lock: { set: 'mci', name: 'shield-lock-outline' },
  shield_with_heart: { set: 'mci', name: 'shield-check' },
  toll: { set: 'mi', name: 'toll' },
  gavel: { set: 'mi', name: 'gavel' },
  texture: { set: 'mi', name: 'texture' },
  view_in_ar: { set: 'mi', name: 'view-in-ar' },
  '3d_rotation': { set: 'mi', name: '3d-rotation' },
  splitscreen: { set: 'mci', name: 'view-split-vertical' },
  space_dashboard: { set: 'mci', name: 'view-dashboard-outline' },
  compress: { set: 'mi', name: 'compress' },
  self_improvement: { set: 'mi', name: 'self-improvement' },
  sports_gymnastics: { set: 'mci', name: 'human-female-dance' },
  celebration: { set: 'mi', name: 'celebration' },
  event_seat: { set: 'mi', name: 'event-seat' },
  photo_camera_back: { set: 'mi', name: 'photo-camera-back' },
  dashboard_customize: { set: 'mi', name: 'dashboard-customize' },
  animation: { set: 'mi', name: 'animation' },
  design_services: { set: 'mi', name: 'design-services' },
  auto_awesome: { set: 'mci', name: 'hanger' },
  qr_code_scanner: { set: 'mi', name: 'qr-code-scanner' },
};

export function Icon({
  name,
  size = 22,
  color = colors.onSurface,
  style,
}: {
  name: string;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
}) {
  const a = ALIAS[name];
  if (a?.set === 'mci') return <MaterialCommunityIcons name={a.name as never} size={size} color={color} style={style} />;
  const mi = a?.name ?? name.replace(/_/g, '-');
  if (mi in MaterialIcons.glyphMap) return <MaterialIcons name={mi as never} size={size} color={color} style={style} />;
  if (mi in MaterialCommunityIcons.glyphMap) return <MaterialCommunityIcons name={mi as never} size={size} color={color} style={style} />;
  return <MaterialIcons name="circle" size={size * 0.4} color={color} style={style} />;
}
