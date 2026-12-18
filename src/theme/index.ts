// Design tokens — Classic "Couture": white and black luxury.
// Clean white pages, black type and black primary buttons, thin antique-gold details and big real photography.
// Gen-Z keeps its own sticker palette below.
// The signature detail is a running "tailor's stitch" line (see components/Zari.tsx).
import { Platform, TextStyle, ViewStyle } from 'react-native';
import { readMode, readPalette } from './mode';

export const MODE = readMode();
export const GENZ = MODE === 'genz';
/** Which Gen-Z palette is chosen (only used when GENZ). */
export const PALETTE = readPalette();
const MATCHA = GENZ && PALETTE === 'matcha';

const classic = {
  // white surfaces
  surface: '#FFFFFF', // page background
  surfaceDim: '#E6E4DF',
  surfaceLowest: '#FFFFFF', // cards
  surfaceLow: '#F6F6F7',
  surfaceContainer: '#F1F0EC',
  surfaceHigh: '#E9E7E2',
  surfaceHighest: '#DFDCD5',
  onSurface: '#111111', // near-black type
  onSurfaceVariant: '#5E5E5E',
  outline: '#8C8C8C',
  outlineVariant: '#D8D7D3',
  ghost: 'rgba(0,0,0,0.07)',
  inputBorder: '#DAD9D5',
  tag: '#F3F2EE',

  // black — brand + primary actions
  night: '#0B0B0B', // darkest hero background
  primary: '#111111',
  primaryDark: '#000000',
  onPrimary: '#FFFFFF',
  primaryFixed: '#E7E5E0',
  primarySoft: '#F4F3EF',
  onPrimaryContainer: '#D4D7DC', // platinum on black (toast icon etc.)

  // platinum silver — thin details, ratings, premium moments (names kept as gold*)
  gold: '#8A8F98',
  goldLight: '#D4D7DC',
  secondary: '#3F434A', // links: graphite (AA on white)
  secondaryContainer: '#ECEEF1',
  goldSoft: '#F4F5F7',

  // deep red — sale badges, highlights
  maroon: '#8C1D2C',
  tertiaryContainer: '#6E1622',
  maroonSoft: '#F8E9E9',
  blush: '#F6EEEC',

  error: '#C62E3D',
  errorContainer: '#FCE3E5',
  success: '#2D8A5A',
  emerald: '#1F6B4A',
  warning: '#D98A1C',
  charcoal: '#111111',
  ivory: '#FFFFFF',
  hairline: '#ECEAE5',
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
/** Gen-Z "Matcha Latte": oat-milk paper, matcha green, honey and strawberry, deep forest ink outlines. */
const matcha: typeof classic = {
  surface: '#F7F3EA', surfaceDim: '#E3DBCB', surfaceLowest: '#FFFFFF', surfaceLow: '#EFE8DA', surfaceContainer: '#E6EFD9', surfaceHigh: '#D9E6C8', surfaceHighest: '#CBDBB5',
  onSurface: '#1F2A1C', onSurfaceVariant: '#4F5B47', outline: '#7F8A74', outlineVariant: '#C9D2BC', ghost: 'rgba(31,42,28,0.08)', inputBorder: '#1F2A1C', tag: '#E6EFD9',
  night: '#1F2A1C', primary: '#4E7A2E', primaryDark: '#36561F', onPrimary: '#FFFFFF', primaryFixed: '#D6E8C2', primarySoft: '#E8F2DC', onPrimaryContainer: '#F5D76E',
  gold: '#B07A1E', goldLight: '#F5D76E', secondary: '#8A4B2A', secondaryContainer: '#F7E7B4', goldSoft: '#FBF1D0',
  maroon: '#D65A3F', tertiaryContainer: '#B8472F', maroonSoft: '#FCE3DA', blush: '#F8CFC2',
  error: '#D2373F', errorContainer: '#FDE1E1', success: '#2E8B57', emerald: '#23744A', warning: '#E0A100', charcoal: '#1F2A1C', ivory: '#FFFFFF', hairline: '#E2E6D6', white: '#ffffff', black: '#000000',
};
export const colors = MATCHA ? matcha : GENZ ? genz : classic;

/** Pastel blocks (Home, tiles, stickers). Classic maps them to soft couture tones. */
export const pal = MATCHA
  ? { lilac: '#DCE9C8', butter: '#F7E7B4', mint: '#CDEBD3', peach: '#F8D9C7', bubble: '#F6D3CC', sky: '#D8E7E4', hot: '#D65A3F', sun: '#F5D76E', grape: '#4E7A2E' }
  : GENZ
  ? { lilac: '#E6D6FF', butter: '#FFF0A3', mint: '#C6F1DC', peach: '#FFD5C2', bubble: '#FFC9DF', sky: '#CFE6FF', hot: '#FF4F9A', sun: '#FFD84D', grape: '#6C3BD1' }
  : { lilac: '#F2F1EE', butter: '#F4F5F7', mint: '#EEF1EC', peach: '#F6EFE8', bubble: '#F5EDEC', sky: '#EEF0F2', hot: '#8C1D2C', sun: '#C9CDD4', grape: '#111111' };
/** Outline colour / width for cards, buttons and chips. */
export const EDGE = GENZ ? colors.onSurface : '#DAD9D5';
export const BW = GENZ ? 2 : 1;
/** Sticker (hard offset) shadow in Gen-Z, soft lift in Classic. */
export const sticker = (x = 4, c = colors.onSurface): ViewStyle =>
  GENZ
    ? (Platform.select({ web: { boxShadow: `${x}px ${x}px 0 ${c}` } as ViewStyle, default: { shadowColor: c, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: x, height: x }, elevation: 4 } }) as ViewStyle)
    : (Platform.select({ web: { boxShadow: `0 ${x + 2}px ${x * 4}px rgba(0,0,0,0.08)` } as ViewStyle, default: { shadowColor: '#000000', shadowOpacity: 0.1, shadowRadius: x * 2, shadowOffset: { width: 0, height: x }, elevation: 3 } }) as ViewStyle);

/** Hero gradients (black → charcoal) used by headers, banners and login. */
type Grad = readonly [string, string] | readonly [string, string, string];
const gradClassic: Record<'hero' | 'silk' | 'champagne' | 'rose' | 'dusk', Grad> = {
  hero: ['#050505', '#141414', '#26282C'] as const,
  silk: ['#111111', '#2B2B2B'] as const,
  champagne: ['#F4F5F7', '#C9CDD4'] as const,
  rose: ['#6E1622', '#8C1D2C'] as const,
  dusk: ['#141414', '#2A2A2A'] as const,
};
const gradGenz: typeof gradClassic = {
  hero: ['#24131F', '#6C3BD1', '#FF4F9A'],
  silk: ['#6C3BD1', '#FF4F9A'],
  champagne: ['#FFF0A3', '#FFD84D'],
  rose: ['#FF4F9A', '#FF7AB6'],
  dusk: ['#24131F', '#4A25A0'],
};
const gradMatcha: typeof gradClassic = {
  hero: ['#1F2A1C', '#4E7A2E', '#A8C686'],
  silk: ['#4E7A2E', '#A8C686'],
  champagne: ['#F7E7B4', '#F5D76E'],
  rose: ['#D65A3F', '#EE8B72'],
  dusk: ['#1F2A1C', '#36561F'],
};
export const gradients = MATCHA ? gradMatcha : GENZ ? gradGenz : gradClassic;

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
  web: { boxShadow: '0 6px 18px rgba(0,0,0,0.06), 0 1px 3px rgba(0,0,0,0.05)' } as ViewStyle,
  default: { shadowColor: '#000000', shadowOpacity: 0.1, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
}) as ViewStyle;

export const tabular: TextStyle = { fontVariant: ['tabular-nums'] };

/** Max content width so the phone layout also looks right on tablet / desktop web. */
export const MAX_W = 520;
