import React from 'react';
import { Image, ImageStyle, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { IMAGES } from '@/data/images';
import { colors, fonts } from '@/theme';
import { Icon } from './Icon';
import { T } from './ui';
import { SketchArt } from '@/sketch/SketchArt';
import { SketchView } from '@/sketch/types';

/** Warm placeholder palettes so empty images still look like the Stitch design. */
const PALETTES: [string, string][] = [
  // undyed cotton, sand, stone, clay, faded indigo — calm stand-ins until real photos are added
  ['#F4E9EC', '#E8D6DC'],
  ['#F3EBE2', '#E6D7C6'],
  ['#EEE7F1', '#DCCFE2'],
  ['#F6EBE3', '#E9D3C3'],
  ['#EFE9EB', '#DDD2D6'],
];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/**
 * Shows an image by registry key (data/images.ts), a local file uri, or an https url.
 * Falls back to a branded placeholder when no image has been added yet.
 */
export function Photo({
  src,
  style,
  label,
  icon = 'checkroom',
  rounded = 0,
  children,
  contentFit = 'cover',
  art,
}: {
  /** draw this garment when there is no photo yet */
  art?: SketchView;
  src?: string;
  style?: StyleProp<ViewStyle>;
  label?: string;
  icon?: string;
  rounded?: number;
  children?: React.ReactNode;
  contentFit?: 'cover' | 'contain';
}) {
  let source: any;
  if (src) {
    if (/^(https?:|file:|data:|blob:|content:|ph:)/.test(src)) source = { uri: src };
    else source = IMAGES[src];
  }
  const pal = PALETTES[hash(src || label || 'x') % PALETTES.length];
  return (
    <View style={[{ overflow: 'hidden', borderRadius: rounded, backgroundColor: pal[0] }, style]}>
      {source ? (
        <Image source={source} style={StyleSheet.absoluteFill as StyleProp<ImageStyle>} resizeMode={contentFit} />
      ) : (
        art ? (
          <LinearGradient colors={pal} style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', paddingVertical: '4%' }]}>
            <View style={{ width: '82%', height: '100%' }}>
              <SketchArt view={art} uid={`ph-${hash((src || label || 'x') + JSON.stringify(art.garment).length)}`} showGuide={false} background="transparent" />
            </View>
          </LinearGradient>
        ) : (
        <LinearGradient colors={pal} style={[StyleSheet.absoluteFill, styles.ph]}>
          <Icon name={icon} size={28} color="rgba(95,87,77,0.45)" />
          {label ? (
            <T numberOfLines={2} style={styles.phText}>
              {label}
            </T>
          ) : null}
        </LinearGradient>
        )
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  ph: { alignItems: 'center', justifyContent: 'center', padding: 8 },
  phText: { fontFamily: fonts.bodyMedium, fontSize: 10, color: 'rgba(27,28,26,0.45)', textAlign: 'center', marginTop: 4 },
});

export const C = colors;
