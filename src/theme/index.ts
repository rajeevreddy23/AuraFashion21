// Design tokens — Classic "Ivory & Gold": a bridal-boutique look.
// Warm ivory paper, deep maroon ink and actions, antique-gold accents. Gen-Z keeps its own palette below.
// The signature detail is a running "tailor's stitch" line (see components/Zari.tsx).
import { Platform, TextStyle, ViewStyle } from 'react-native';
import { readMode } from './mode';

export const MODE = readMode();
export const GENZ = MODE === 'genz';

const classic = {
  // ivory paper surfaces
  surface: '#FBF6EC', // page background
  surfaceDim: '#EADFC9',
  surfaceLowest: '#FFFDF8', // cards
  surfaceLow: '#F8F1E3',
  surfaceContainer: '#F3EAD7',
  surfaceHigh: '#ECE0C8',
  surfaceHighest: '#E4D5B9',
  onSurface: '#2A0F15', // maroon-black ink
  onSurfaceVariant: '#6B4F4C',
  outline: '#9B8574',
  outlineVariant: '#DCCDB2',
  ghost: 'rgba(90,25,30,0.07)',
  inputBorder: '#E3D4B7',
  tag: '#F6EDDA',

  // maroon — brand + primary actions
  night: '#2B0A11', // darkest hero background
  primary: '#7A1F2B',
  primaryDark: '#551320',
  onPrimary: '#FFFFFF',
  primaryFixed: '#F1D6D1',
  primarySoft: '#F8ECE5',
  onPrimaryContainer: '#E9C77B', // gold on dark (toast icon etc.)

  // antique gold — premium accents, ratings, "try" moments
  gold: '#B38427',
  goldLight: '#E9C77B',
  secondary: '#8A5A12', // links: deep gold (AA on ivory)
  secondaryContainer: '#F4E4BE',
  goldSoft: '#FAF1DC',

  // garnet — fashion highlights, badges
  maroon: '#A6303D',
  tertiaryContainer: '#8C2232',
  maroonSoft: '#F9E5E1',
  blush: '#F9E5E1',

  error: '#C62E3D',
  errorContainer: '#FCE3E5',
  success: '#2D8A5A',
  emerald: '#1F6B4A',
  warning: '#D98A1C',
  charcoal: '#2A0F15',
  ivory: '#FFFDF8',
  hairline: '#EEE3CD',
  white: '#ffffff',
  black: '#000000',
};

/** Gen-Z look: cream paper, grape + hot-pink + sun-yellow, ink outlines. Same token names, so every screen follows. */
const genz: typeof classic = {
  surface: '#FFF9F2', surfaceDim: '#F0E4D6', surfaceLowest: '#FFFFFF', surfaceLow: '#FFF3E6', surfaceContainer: '#F4ECFF', surfaceHigh: '#E9DDFB', surfaceHighest: '#DFCFF6',
  onSurface: '#24131F', onSurfaceVariant: '#5E4B66', outline: '#8A7595', outlineVariant: '#CDBFE0', ghost: 'rgba(36,19,31,0.08)', inputBorder: '#24131F', tag: '#F4ECFF',
  night: '#24131F', primary: '#6C3BD1', primaryDark: '#4A25A0', onPrimary: '#FFFFFF', primaryFixed: '#E6D6FF', primarySoft: '#EFE5FF', onPrimaryContainer: '#FFD84D',
  gold: '#E39A00', goldLight: '#FFD84D', secondary: '#C2257A', secondaryContainer: '#FFF0A3', goldSoft: '#FFF6C8',
  maroon: '#FF4F9A', tertiaryContainer: '#D93A82', maroonSoft: '#FFE1EE', blush: '#FFC9DF',
  error: '#E5243B', errorContainer: '#FFE0E4', success: '#1E9E62', emerald: '#168A55', warning: '#F59E0B', charcoal: '#24131F', ivory: '#FFFFFF', hairline: '#E6DAF2', white: '#ffffff', black: '#000000',
};
export const colors = GENZ ? genz : classic;

/** Pastel blocks (Home, tiles, stickers). Classic maps them to soft couture tones. */
export const pal = GENZ
  ? { lilac: '#E6D6FF', butter: '#FFF0A3', mint: '#C6F1DC', peach: '#FFD5C2', bubble: '#FFC9DF', sky: '#CFE6FF', hot: '#FF4F9A', sun: '#FFD84D', grape: '#6C3BD1' }
  : { lilac: '#F6E9E3', butter: '#FAF1DC', mint: '#EDF0E1', peach: '#FBEADC', bubble: '#F9E5E1', sky: '#F0ECE2', hot: '#A6303D', sun: '#E9C77B', grape: '#7A1F2B' };
/** Outline colour / width for cards, buttons and chips. */
export const EDGE = GENZ ? '#24131F' : '#E3D4B7';
export const BW = GENZ ? 2 : 1;
/** Sticker (hard offset) shadow in Gen-Z, soft lift in Classic. */
export const sticker = (x = 4, c = '#24131F'): ViewStyle =>
  GENZ
    ? (Platform.select({ web: { boxShadow: `${x}px ${x}px 0 ${c}` } as ViewStyle, default: { shadowColor: c, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: x, height: x }, elevation: 4 } }) as ViewStyle)
    : (Platform.select({ web: { boxShadow: `0 ${x + 2}px ${x * 4}px rgba(70,30,20,0.10)` } as ViewStyle, default: { shadowColor: '#46200F', shadowOpacity: 0.1, shadowRadius: x * 2, shadowOffset: { width: 0, height: x }, elevation: 3 } }) as ViewStyle);

/** Hero gradients (night → maroon → garnet) used by headers, banners and login. */
type Grad = readonly [string, string] | readonly [string, string, string];
const gradClassic: Record<'hero' | 'silk' | 'champagne' | 'rose' | 'dusk', Grad> = {
  hero: ['#2B0A11', '#6B1A26', '#8E2A34'] as const,
  silk: ['#7A1F2B', '#A6303D'] as const,
  champagne: ['#F6E7C4', '#E2BE6E'] as const,
  rose: ['#8C2232', '#A6303D'] as const,
  dusk: ['#3A0F18', '#5E1A24'] as const,
};
const gradGenz: typeof gradClassic = {
  hero: ['#24131F', '#6C3BD1', '#FF4F9A'],
  silk: ['#6C3BD1', '#FF4F9A'],
  champagne: ['#FFF0A3', '#FFD84D'],
  rose: ['#FF4F9A', '#FF7AB6'],
  dusk: ['#24131F', '#4A25A0'],
};
export const gradients = GENZ ? gradGenz : gradClassic;

export const fonts = {
  serif: GENZ ? 'PlusJakartaSans_800ExtraBold' : 'CormorantGaramond_600SemiBold', // display (brand, hero titles): chunky in Gen-Z, couture serif in Classic
  serifItalic: GENZ ? 'PlusJakartaSans_700Bold' : 'CormorantGaramond_500Medium_Italic',
  display: 'PlusJakartaSans_800ExtraBold',
  displayItalic: 'PlusJakartaSans_700Bold',
  head: 'PlusJakartaSans_700Bold',
  headSemi: 'PlusJakartaSans_600SemiBold',
  headExtra: 'PlusJakartaSans_800ExtraBold',
  body: 'DMSans_400Regular',
  bodyMedium: 'DMSans_500Medium',
  bodySemi: 'DMSans_600SemiBold',
  bodyBold: 'DMSans_700Bold',
};

export const type = {
  displayLg: { fontFamily: fonts.serif, fontSize: 34, lineHeight: 38, letterSpacing: -0.3, ...(GENZ ? { textTransform: 'lowercase' as const } : null) },
  headlineLg: { fontFamily: fonts.head, fontSize: 24, lineHeight: 30, letterSpacing: -0.4 },
  headlineMd: { fontFamily: fonts.head, fontSize: 20, lineHeight: 26, letterSpacing: -0.3 },
  eyebrow: { fontFamily: fonts.bodySemi, fontSize: 11, lineHeight: 15, letterSpacing: 1.6, textTransform: 'uppercase' },
  headlineSm: { fontFamily: fonts.headSemi, fontSize: 18, lineHeight: 24, letterSpacing: -0.2 },
  titleLg: { fontFamily: fonts.headSemi, fontSize: 16, lineHeight: 22 },
  headlineSmSerif: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 26, ...(GENZ ? { textTransform: 'lowercase' as const, letterSpacing: -0.4 } : null) },
  titleSm: { fontFamily: fonts.bodySemi, fontSize: 14, lineHeight: 20 },
  bodyLg: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  bodyMd: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  bodySm: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16 },
  labelLg: { fontFamily: fonts.bodySemi, fontSize: 14, lineHeight: 18, letterSpacing: 0.14 },
  labelMd: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 16, letterSpacing: 0.12 },
  labelSm: { fontFamily: fonts.bodyMedium, fontSize: 10, lineHeight: 14, letterSpacing: 0.2 },
} satisfies Record<string, TextStyle>;

export const radius = GENZ ? { sm: 8, base: 12, md: 14, lg: 18, xl: 24, full: 9999 } : { sm: 6, base: 10, md: 12, lg: 16, xl: 20, full: 9999 };
export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, gutter: 12, margin: 16 };

/** Soft warm lift. */
export const shadow: ViewStyle = GENZ ? sticker(3) : Platform.select({
  web: { boxShadow: '0 6px 18px rgba(70,30,20,0.08), 0 1px 3px rgba(70,30,20,0.06)' } as ViewStyle,
  default: { shadowColor: '#46200F', shadowOpacity: 0.1, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
}) as ViewStyle;

export const tabular: TextStyle = { fontVariant: ['tabular-nums'] };

/** Max content width so the phone layout also looks right on tablet / desktop web. */
export const MAX_W = 520;
