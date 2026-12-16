/**
 * Atelier: the studio's own dark workspace palette (Classic). Charcoal panels, an ivory drawing canvas,
 * platinum for the selected tool. Same token names as the app theme, so studio screens swap one import.
 * Gen-Z keeps its own palette.
 */
import { GENZ, colors as app } from '@/theme';

const dark = {
  ...app,
  surface: '#141416', // workspace
  surfaceDim: '#0F0F11',
  surfaceLowest: '#1C1C1F', // panels and cards
  surfaceLow: '#19191C',
  surfaceContainer: '#242428',
  surfaceHigh: '#2C2C31',
  surfaceHighest: '#35353B',
  onSurface: '#EEECE8',
  onSurfaceVariant: '#A6A49F',
  outline: '#6F6E6A',
  outlineVariant: '#303035',
  ghost: 'rgba(255,255,255,0.08)',
  inputBorder: '#3A3A40',
  tag: '#242428',
  hairline: '#2A2A2F',
  // selected tools and main actions: platinum chip with dark type
  primary: '#E4E2DD',
  primaryDark: '#FFFFFF',
  onPrimary: '#141416',
  primarySoft: '#26262B',
  primaryFixed: '#2C2C31',
  charcoal: '#E4E2DD',
  white: '#141416', // type on a selected (platinum) chip
  secondary: '#C9CDD3',
  secondaryContainer: '#2C2C31',
  goldSoft: '#2C2C31',
};

export const colors = GENZ ? app : dark;
/** the drawing canvas stays ivory on the dark workspace */
export const CANVAS = '#F7F4EE';
