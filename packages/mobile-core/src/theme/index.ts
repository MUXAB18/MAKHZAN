import { colors } from './colors';

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radii = { sm: 12, md: 16, lg: 24, xl: 28, pill: 999 } as const;

/** Display (headlines, prices) uses Bricolage Grotesque; everything else is Poppins (see ./fonts). */
export const fonts = {
  display: 'BricolageGrotesque_800ExtraBold',
  displaySemibold: 'BricolageGrotesque_700Bold',
  sans: 'Poppins_400Regular',
  sansBold: 'Poppins_700Bold',
} as const;

export const typography = {
  display: { fontSize: 32, fontWeight: '700', lineHeight: 36, letterSpacing: -0.6 },
  title: { fontSize: 28, fontWeight: '700', lineHeight: 34, letterSpacing: -0.4 },
  heading: { fontSize: 20, fontWeight: '700', lineHeight: 26 },
  label: { fontSize: 14, fontWeight: '600', lineHeight: 20 },
  body: { fontSize: 16, fontWeight: '400', lineHeight: 22 },
  caption: { fontSize: 13, fontWeight: '400', lineHeight: 18 },
} as const;

/** Soft, green-tinted elevation for cards and floating bars. */
export const shadows = {
  card: {
    shadowColor: '#14201A',
    shadowOpacity: 0.1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  float: {
    shadowColor: '#0F3D2B',
    shadowOpacity: 0.35,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
} as const;

/** Minimum touch target (Apple HIG / Material: 44-48 dp). */
export const TOUCH_TARGET = 48;

/** Single source of design tokens for the mobile app. */
export const theme = { colors, spacing, radii, typography, fonts, shadows } as const;

export type Theme = typeof theme;
export type TypographyVariant = keyof typeof typography;
