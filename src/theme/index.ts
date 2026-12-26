// Design tokens — Classic "Couture": white and black luxury.
// Clean white pages, black type and black primary buttons, thin antique-gold details and big real photography.
// Gen-Z keeps its own sticker palette below.
// The signature detail is a running "tailor's stitch" line (see components/Zari.tsx).
import { Platform, TextStyle, ViewStyle } from 'react-native';
import { readClassicPalette, readMode, readPalette } from './mode';

export const MODE = readMode();
export const GENZ = MODE === 'genz';
/** Which Gen-Z palette is chosen (only used when GENZ). */
export const PALETTE = readPalette();
/** Which Classic palette is chosen (only used when not GENZ). */
export const CLASSIC_PALETTE = readClassicPalette();
const RANI = !GENZ && CLASSIC_PALETTE === 'rani';
const PEACOCK = !GENZ && CLASSIC_PALETTE === 'peacock';
/** Classic "Pearl" (the default Classic look): pearl ivory, midnight navy and champagne. */
export const PEARL = !GENZ && CLASSIC_PALETTE === 'pearl';
const STREET = GENZ && PALETTE === 'street';
/** Gen-Z "Fresh Drop": the clean shopping-app look (flat white cards, thin borders, soft shadows, no stickers). */
export const FRESH = GENZ && PALETTE === 'fresh';

const classic = {
  // white surfaces
  surface: '#FCFBF9', // page background: soft pearl, so white cards and photos lift off it
  surfaceDim: '#E6E4DF',
  surfaceLowest: '#FFFFFF', // cards
  surfaceLow: '#F6F4F0',
  surfaceContainer: '#F1EFEA',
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
  hairline: '#ECE8E1',
  white: '#ffffff',
  black: '#000000',
};

/** Classic "Rani": deep wine and old gold on warm ivory. */
const rani: typeof classic = {
  ...classic,
  surface: '#FFFCF9', surfaceDim: '#EBDFD6', surfaceLow: '#FBF4EF', surfaceContainer: '#F7ECE6', surfaceHigh: '#F0E0D8', surfaceHighest: '#E8D3C9',
  onSurface: '#26101A', onSurfaceVariant: '#6A5159', outline: '#8F7780', outlineVariant: '#E0CFC8', ghost: 'rgba(60,10,30,0.07)', inputBorder: '#DFCBC4', tag: '#F9EFE9',
  night: '#2A0714', primary: '#7A1436', primaryDark: '#560B25', primaryFixed: '#F4DDE2', primarySoft: '#FAECEF', onPrimaryContainer: '#EBCB8B',
  gold: '#946A1E', goldLight: '#EBCB8B', secondary: '#7D5716', secondaryContainer: '#F8ECD3', goldSoft: '#FCF5E6', maroon: '#A3173F', tertiaryContainer: '#7A1436', maroonSoft: '#FBE6EB', hairline: '#F0E3DC', charcoal: '#26101A',
};
/** Classic "Peacock": peacock green and brass on cool white. */
const peacock: typeof classic = {
  ...classic,
  surface: '#FBFDFC', surfaceDim: '#DCE6E2', surfaceLow: '#F2F7F5', surfaceContainer: '#E9F2EF', surfaceHigh: '#DCEAE5', surfaceHighest: '#CCDFD9',
  onSurface: '#0C2321', onSurfaceVariant: '#4C6360', outline: '#758B87', outlineVariant: '#CEDCD8', ghost: 'rgba(4,40,36,0.07)', inputBorder: '#CBDAD5', tag: '#EDF5F2',
  night: '#04211F', primary: '#0B4F4A', primaryDark: '#063733', primaryFixed: '#D9EBE6', primarySoft: '#E8F3F0', onPrimaryContainer: '#E6CB85',
  gold: '#86651D', goldLight: '#E6CB85', secondary: '#735515', secondaryContainer: '#F5ECD2', goldSoft: '#FAF6E8', maroon: '#A6432B', tertiaryContainer: '#8A3520', maroonSoft: '#FBEAE4', hairline: '#E2ECE8', charcoal: '#0C2321',
};

/** Classic "Pearl": pearl-ivory pages, midnight-navy ink and buttons, champagne details and a dusty-rose accent. */
const pearl: typeof classic = {
  ...classic,
  surface: '#FBF8F3', surfaceDim: '#E8E1D6', surfaceLowest: '#FFFFFF', surfaceLow: '#F5F0E8', surfaceContainer: '#EFE8DD', surfaceHigh: '#E6DDD0', surfaceHighest: '#DBD0C0',
  onSurface: '#1C2333', onSurfaceVariant: '#5C6273', outline: '#8E909B', outlineVariant: '#DDD6CB', ghost: 'rgba(28,35,51,0.07)', inputBorder: '#D9D1C4', tag: '#F3EDE4',
  night: '#0E1626', primary: '#1C2A44', primaryDark: '#111B2E', primaryFixed: '#E3E6EE', primarySoft: '#EEF0F5', onPrimaryContainer: '#E6CFA7',
  gold: '#9A7445', goldLight: '#E6CFA7', secondary: '#6E5333', secondaryContainer: '#F4EAD9', goldSoft: '#FAF4EA',
  maroon: '#9B2F4A', tertiaryContainer: '#7C2238', maroonSoft: '#F8E7EA', blush: '#F6ECEC', hairline: '#EDE6DA', charcoal: '#1C2333',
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
/** Gen-Z "Y2K Street": studio-concrete paper, oxblood patent leather, washed grey denim, sage jersey,
 *  bandana orange and rust, with chocolate-brown piping as the ink outline. */
const street: typeof classic = {
  surface: '#F3F1EC', surfaceDim: '#E2DED6', surfaceLowest: '#FFFFFF', surfaceLow: '#EBE7DF', surfaceContainer: '#E4EDE0', surfaceHigh: '#D6E3CF', surfaceHighest: '#C8D8BF',
  onSurface: '#2A1A16', onSurfaceVariant: '#5B4A42', outline: '#8A7B72', outlineVariant: '#D2CAC0', ghost: 'rgba(42,26,22,0.08)', inputBorder: '#2A1A16', tag: '#E4EDE0',
  night: '#2A1A16', primary: '#7A1B27', primaryDark: '#561019', onPrimary: '#FFFFFF', primaryFixed: '#F1D7DA', primarySoft: '#F8E8EA', onPrimaryContainer: '#F08A5D',
  gold: '#A3502A', goldLight: '#A9C7A1', secondary: '#4B5552', secondaryContainer: '#DDE3E0', goldSoft: '#EEF3EA',
  maroon: '#C9542B', tertiaryContainer: '#A8431F', maroonSoft: '#FBE2D6', blush: '#F6CDB8',
  error: '#C62E3D', errorContainer: '#FCE3E5', success: '#3E7D4F', emerald: '#2F6B42', warning: '#D9881C', charcoal: '#2A1A16', ivory: '#FFFFFF', hairline: '#E5DFD6', white: '#ffffff', black: '#000000',
};
/** Gen-Z "Fresh Drop": white store pages, electric violet for actions, coral for deals and lime for "new" badges. */
const fresh: typeof classic = {
  surface: '#F5F5F8', surfaceDim: '#E6E6EC', surfaceLowest: '#FFFFFF', surfaceLow: '#F0F0F5', surfaceContainer: '#F1EDFF', surfaceHigh: '#E7E1FF', surfaceHighest: '#DAD2FF',
  onSurface: '#14141F', onSurfaceVariant: '#5D5F6E', outline: '#9194A3', outlineVariant: '#E3E4EB', ghost: 'rgba(20,20,31,0.06)', inputBorder: '#DCDDE5', tag: '#F1EDFF',
  night: '#14141F', primary: '#5B2EFF', primaryDark: '#3F17D6', onPrimary: '#FFFFFF', primaryFixed: '#E4DCFF', primarySoft: '#F1ECFF', onPrimaryContainer: '#C8F53B',
  gold: '#F29D0B', goldLight: '#C8F53B', secondary: '#5B2EFF', secondaryContainer: '#EEF9C8', goldSoft: '#F6FCE0',
  maroon: '#FF3D71', tertiaryContainer: '#E0245A', maroonSoft: '#FFE5EC', blush: '#FFD3E0',
  error: '#E5243B', errorContainer: '#FFE0E4', success: '#0E9F6E', emerald: '#0B8A5F', warning: '#F59E0B', charcoal: '#14141F', ivory: '#FFFFFF', hairline: '#ECEDF2', white: '#ffffff', black: '#000000',
};
export const colors = FRESH ? fresh : STREET ? street : GENZ ? genz : RANI ? rani : PEACOCK ? peacock : PEARL ? pearl : classic;

/** Pastel blocks (Home, tiles, stickers). Classic maps them to soft couture tones. */
export const pal = FRESH
  ? { lilac: '#EFEAFF', butter: '#FFF6D9', mint: '#DFF7EC', peach: '#FFE8DE', bubble: '#FFE3EC', sky: '#E3EEFF', hot: '#FF3D71', sun: '#C8F53B', grape: '#5B2EFF' }
  : STREET
  ? { lilac: '#DDE9D6', butter: '#EDE3D2', mint: '#CFE3C8', peach: '#F7D2BF', bubble: '#EAC7CB', sky: '#D9DEDC', hot: '#C9542B', sun: '#A9C7A1', grape: '#7A1B27' }
  : GENZ
  ? { lilac: '#E6D6FF', butter: '#FFF0A3', mint: '#C6F1DC', peach: '#FFD5C2', bubble: '#FFC9DF', sky: '#CFE6FF', hot: '#FF4F9A', sun: '#FFD84D', grape: '#6C3BD1' }
  : PEARL
  ? { lilac: '#F0EEF4', butter: '#F7F0E4', mint: '#EDF1EC', peach: '#F6ECE4', bubble: '#F6EAEC', sky: '#EBEFF5', hot: '#9B2F4A', sun: '#E6CFA7', grape: colors.primary }
  : { lilac: '#F2F1EE', butter: '#F4F5F7', mint: '#EEF1EC', peach: '#F6EFE8', bubble: '#F5EDEC', sky: '#EEF0F2', hot: '#8C1D2C', sun: '#C9CDD4', grape: colors.primary };
/** Outline colour / width for cards, buttons and chips. */
export const EDGE = FRESH ? colors.outlineVariant : GENZ ? colors.onSurface : PEARL ? '#DDD6CB' : '#DAD9D5';
export const BW = FRESH ? 1 : GENZ ? 2 : 1;
/** Sticker (hard offset) shadow in Gen-Z, soft lift in Classic. */
export const sticker = (x = 4, c = colors.onSurface): ViewStyle =>
  GENZ && !FRESH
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
const gradRani: typeof gradClassic = { hero: ['#2A0714', '#560B25', '#7A1436'], silk: ['#7A1436', '#A3173F'], champagne: ['#FCF5E6', '#EBCB8B'], rose: ['#7A1436', '#A3173F'], dusk: ['#2A0714', '#560B25'] };
const gradPearl: typeof gradClassic = { hero: ['#0B1220', '#16213A', '#26355A'], silk: ['#1C2A44', '#2E3F63'], champagne: ['#FAF4EA', '#E6CFA7'], rose: ['#7C2238', '#9B2F4A'], dusk: ['#0E1626', '#1C2A44'] };
const gradPeacock: typeof gradClassic = { hero: ['#04211F', '#063733', '#0B4F4A'], silk: ['#0B4F4A', '#1B7068'], champagne: ['#FAF6E8', '#E6CB85'], rose: ['#8A3520', '#A6432B'], dusk: ['#04211F', '#063733'] };
const gradGenz: typeof gradClassic = {
  hero: ['#24131F', '#6C3BD1', '#FF4F9A'],
  silk: ['#6C3BD1', '#FF4F9A'],
  champagne: ['#FFF0A3', '#FFD84D'],
  rose: ['#FF4F9A', '#FF7AB6'],
  dusk: ['#24131F', '#4A25A0'],
};
const gradStreet: typeof gradClassic = {
  hero: ['#2A1A16', '#7A1B27', '#C9542B'],
  silk: ['#7A1B27', '#A3502A'],
  champagne: ['#E4EDE0', '#A9C7A1'],
  rose: ['#C9542B', '#F08A5D'],
  dusk: ['#2A1A16', '#4B5552'],
};
const gradFresh: typeof gradClassic = {
  hero: ['#2A0FA8', '#5B2EFF', '#FF3D71'],
  silk: ['#5B2EFF', '#8E6BFF'],
  champagne: ['#F6FCE0', '#C8F53B'],
  rose: ['#FF3D71', '#FF7A9C'],
  dusk: ['#14141F', '#3F17D6'],
};
export const gradients = FRESH ? gradFresh : STREET ? gradStreet : GENZ ? gradGenz : RANI ? gradRani : PEACOCK ? gradPeacock : PEARL ? gradPearl : gradClassic;

/** Couture tokens for the Classic dark pieces (hero, slides, edit pages): follow the chosen Classic palette. */
export const lux = {
  night: colors.night,
  hero: gradients.hero,
  onNight: '#FFFFFF',
  onNightSoft: 'rgba(255,255,255,0.72)',
  line: colors.goldLight, // thin frames, quote marks, progress bars on dark
  lineSoft: PEARL ? 'rgba(230,207,167,0.55)' : 'rgba(201,205,212,0.55)',
  ink: colors.onSurface,
  kicker: PEARL ? colors.gold : '#6B6F76',
  paper: colors.surfaceLow,
  photo: colors.surfaceContainer,
  rule: colors.outlineVariant,
};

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
  displayLg: { fontFamily: fonts.serif, fontSize: 34, lineHeight: 38, letterSpacing: -0.3, ...(GENZ && !FRESH ? { textTransform: 'lowercase' as const } : null) },
  headlineLg: { fontFamily: fonts.head, fontSize: 24, lineHeight: 30, letterSpacing: -0.4 },
  headlineMd: { fontFamily: fonts.head, fontSize: 20, lineHeight: 26, letterSpacing: -0.3 },
  eyebrow: { fontFamily: fonts.bodySemi, fontSize: 11, lineHeight: 15, letterSpacing: 1.6, textTransform: 'uppercase' },
  headlineSm: { fontFamily: fonts.headSemi, fontSize: 18, lineHeight: 24, letterSpacing: -0.2 },
  titleLg: { fontFamily: fonts.headSemi, fontSize: 16, lineHeight: 22 },
  headlineSmSerif: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 26, ...(GENZ && !FRESH ? { textTransform: 'lowercase' as const, letterSpacing: -0.4 } : null) },
  titleSm: { fontFamily: fonts.bodySemi, fontSize: 14, lineHeight: 20 },
  bodyLg: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  bodyMd: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  bodySm: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16 },
  labelLg: { fontFamily: fonts.bodySemi, fontSize: 14, lineHeight: 18, letterSpacing: 0.14 },
  labelMd: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 16, letterSpacing: 0.12 },
  labelSm: { fontFamily: fonts.bodyMedium, fontSize: 10, lineHeight: 14, letterSpacing: 0.2 },
} satisfies Record<string, TextStyle>;

export const radius = FRESH ? { sm: 8, base: 12, md: 14, lg: 16, xl: 20, full: 9999 } : GENZ ? { sm: 8, base: 12, md: 14, lg: 18, xl: 24, full: 9999 } : { sm: 6, base: 10, md: 12, lg: 16, xl: 20, full: 9999 };
export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, gutter: 12, margin: 16 };

/** Soft warm lift. */
export const shadow: ViewStyle = GENZ && !FRESH ? sticker(3) : Platform.select({
  web: { boxShadow: '0 6px 18px rgba(0,0,0,0.06), 0 1px 3px rgba(0,0,0,0.05)' } as ViewStyle,
  default: { shadowColor: '#000000', shadowOpacity: 0.1, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
}) as ViewStyle;

export const tabular: TextStyle = { fontVariant: ['tabular-nums'] };

/** Max content width so the phone layout also looks right on tablet / desktop web. */
export const MAX_W = 520;
