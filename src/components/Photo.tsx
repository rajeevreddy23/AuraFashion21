import React, { useState } from 'react';
import { Image, ImageStyle, Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { IMAGES } from '@/data/images';
import { colors, fonts } from '@/theme';
import { Icon } from './Icon';
import { T } from './ui';

/** Warm placeholder palettes so empty images still look like the Stitch design. */
const PALETTES: [string, string][] = [
  // undyed cotton, sand, stone, clay, faded indigo — calm stand-ins until real photos are added
  ['#F4E9EC', '#E8D6DC'],
  ['#F3EBE2', '#E6D7C6'],
  ['#EEE7F1', '#DCCFE2'],
  ['#F6EBE3', '#E9D3C3'],
  ['#EFE9EB', '#DDD2D6'],
];

const WEB = Platform.OS === 'web';

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Full-length collection photos (height over width). Cropping these to the middle cuts the face off, so they are laid from the top. */
function tallness(src: string) {
  const m = /^(black-sequin|emerald-zardozi|purple-silk|rosegold-crystal|ruffle-\w+)-(front|back|side|34|pallu)$/.exec(src);
  return !m ? 0 : m[1] === 'emerald-zardozi' ? 1.94 : m[1] === 'purple-silk' ? 2.43 : 2.35;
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
  src?: string;
  style?: StyleProp<ViewStyle>;
  label?: string;
  icon?: string;
  rounded?: number;
  children?: React.ReactNode;
  contentFit?: 'cover' | 'contain';
  /** drawn stand-in shown when there is no photo yet (e.g. the dress on a model) */
  art?: React.ReactNode;
}) {
  let source: any;
  if (src) {
    if (/^(https?:|file:|data:|blob:|content:|ph:)/.test(src)) source = { uri: src };
    else source = IMAGES[src];
  }
  const tall = src ? tallness(src) : 0;
  const [failed, setFailed] = useState<string | null>(null);
  if (failed && failed === src) source = undefined;
  const pal = PALETTES[hash(src || label || 'x') % PALETTES.length];
  return (
    <View style={[{ overflow: 'hidden', borderRadius: rounded, backgroundColor: pal[0] }, style]}>
      {source && WEB && typeof source.uri === 'string' && /^https?:/.test(source.uri) ? (
        // On the web a plain <img> lets the browser wait until the photo is near the screen and decode it off the main thread.
        React.createElement('img', {
          src: source.uri,
          alt: label ?? '',
          loading: 'lazy',
          decoding: 'async',
          draggable: false,
          onError: () => setFailed(src ?? null),
          style: {
            position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', display: 'block',
            objectFit: contentFit, objectPosition: tall ? 'top' : 'center', pointerEvents: 'none', userSelect: 'none',
          },
        })
      ) : source ? (
        <Image source={source} style={tall && contentFit === 'cover' ? [styles.tall, { aspectRatio: 1 / tall, height: 'auto' }] : styles.fill} resizeMode={contentFit} onError={() => setFailed(src ?? null)} />
      ) : art ? (
        <LinearGradient colors={pal} style={StyleSheet.absoluteFill}>{art}</LinearGradient>
      ) : (
        <LinearGradient colors={pal} style={[StyleSheet.absoluteFill, styles.ph]}>
          <Icon name={icon} size={28} color="rgba(95,87,77,0.45)" />
          {label ? (
            <T numberOfLines={2} style={styles.phText}>
              {label}
            </T>
          ) : null}
        </LinearGradient>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  // explicit size: on web a bundled image otherwise keeps its own pixel size and shows only a zoomed corner
  fill: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' } as ImageStyle,
  tall: { position: 'absolute', top: 0, left: 0, width: '100%' } as ImageStyle,
  ph: { alignItems: 'center', justifyContent: 'center', padding: 8 },
  phText: { fontFamily: fonts.bodyMedium, fontSize: 10, color: 'rgba(27,28,26,0.45)', textAlign: 'center', marginTop: 4 },
});

export const C = colors;
