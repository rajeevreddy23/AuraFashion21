// Design tokens — "Aubergine Atelier": a couture-house look built around a tailor's studio.
// Deep aubergine ink, warm pearl paper, champagne thread and a rose-quartz highlight.
// The signature detail is a running "tailor's stitch" line (see components/Zari.tsx),
// not temple borders, retail blue or emerald bridal — those directions were retired.
import { Platform, TextStyle, ViewStyle } from 'react-native';

export const colors = {
  // pearl paper surfaces
  surface: '#FAF6F3', // page background
  surfaceDim: '#EADFDA',
  surfaceLowest: '#FFFFFF', // cards
  surfaceLow: '#F7F1EE',
  surfaceContainer: '#F2EAE6',
  surfaceHigh: '#ECE1DC',
  surfaceHighest: '#E4D7D1',
  onSurface: '#24131F', // aubergine-black ink
  onSurfaceVariant: '#6F5B67',
  outline: '#9A8892',
  outlineVariant: '#D8CACF',
  ghost: 'rgba(43,18,48,0.07)',
  inputBorder: '#E4D7D8',
  tag: '#F4ECEE',

  // aubergine — brand + primary actions
  night: '#1E0B22', // darkest hero background
  primary: '#4B1D52',
  primaryDark: '#2E1033',
  onPrimary: '#FFFFFF',
  primaryFixed: '#E6D2E8',
  primarySoft: '#F4EAF4',
  onPrimaryContainer: '#EBCB9E', // champagne on dark (toast icon etc.)

  // champagne thread — premium accents, ratings, "try" moments
  gold: '#B6843F',
  goldLight: '#EBCB9E',
  secondary: '#8C3A6B', // links: berry
  secondaryContainer: '#F4E2C8',
  goldSoft: '#F9F0E3',

  // rose quartz — fashion highlights, badges
  maroon: '#C0466F',
  tertiaryContainer: '#9E2F57',
  maroonSoft: '#FBE7EE',
  blush: '#FBE7EE',

  error: '#C62E3D',
  errorContainer: '#FCE3E5',
  success: '#2D8A5A',
  emerald: '#1F6B4A',
  warning: '#D98A1C',
  charcoal: '#24131F',
  ivory: '#FFFFFF',
  hairline: '#EFE4E1',
  white: '#ffffff',
  black: '#000000',
};

/** Hero gradients (night → aubergine → berry) used by headers, banners and login. */
export const gradients = {
  hero: ['#1E0B22', '#4B1D52', '#7A2B63'] as const,
  silk: ['#4B1D52', '#8C3A6B'] as const,
  champagne: ['#F4E2C8', '#E2BE86'] as const,
  rose: ['#9E2F57', '#C0466F'] as const,
  dusk: ['#2E1033', '#5A2A4F'] as const,
};

export const fonts = {
  serif: 'CormorantGaramond_600SemiBold', // couture display (brand, hero titles)
  serifItalic: 'CormorantGaramond_500Medium_Italic',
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
  displayLg: { fontFamily: fonts.serif, fontSize: 34, lineHeight: 38, letterSpacing: -0.3 },
  headlineLg: { fontFamily: fonts.head, fontSize: 24, lineHeight: 30, letterSpacing: -0.4 },
  headlineMd: { fontFamily: fonts.head, fontSize: 20, lineHeight: 26, letterSpacing: -0.3 },
  eyebrow: { fontFamily: fonts.bodySemi, fontSize: 11, lineHeight: 15, letterSpacing: 1.6, textTransform: 'uppercase' },
  headlineSm: { fontFamily: fonts.headSemi, fontSize: 18, lineHeight: 24, letterSpacing: -0.2 },
  titleLg: { fontFamily: fonts.headSemi, fontSize: 16, lineHeight: 22 },
  headlineSmSerif: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 26 },
  titleSm: { fontFamily: fonts.bodySemi, fontSize: 14, lineHeight: 20 },
  bodyLg: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  bodyMd: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  bodySm: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16 },
  labelLg: { fontFamily: fonts.bodySemi, fontSize: 14, lineHeight: 18, letterSpacing: 0.14 },
  labelMd: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 16, letterSpacing: 0.12 },
  labelSm: { fontFamily: fonts.bodyMedium, fontSize: 10, lineHeight: 14, letterSpacing: 0.2 },
} satisfies Record<string, TextStyle>;

export const radius = { sm: 6, base: 10, md: 12, lg: 16, xl: 20, full: 9999 };
export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, gutter: 12, margin: 16 };

/** Soft aubergine-tinted lift. */
export const shadow: ViewStyle = Platform.select({
  web: { boxShadow: '0 6px 18px rgba(43,18,48,0.08), 0 1px 3px rgba(43,18,48,0.06)' } as ViewStyle,
  default: { shadowColor: '#2B1230', shadowOpacity: 0.1, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
}) as ViewStyle;

export const tabular: TextStyle = { fontVariant: ['tabular-nums'] };

/** Max content width so the phone layout also looks right on tablet / desktop web. */
export const MAX_W = 520;
