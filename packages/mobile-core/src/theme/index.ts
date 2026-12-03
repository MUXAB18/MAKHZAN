import { colors } from './colors';

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radii = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

export const typography = {
  title: { fontSize: 28, fontWeight: '700', lineHeight: 34 },
  heading: { fontSize: 20, fontWeight: '600', lineHeight: 26 },
  label: { fontSize: 14, fontWeight: '600', lineHeight: 20 },
  body: { fontSize: 16, fontWeight: '400', lineHeight: 22 },
  caption: { fontSize: 13, fontWeight: '400', lineHeight: 18 },
} as const;

/** Minimum touch target (Apple HIG / Material: 44-48 dp). */
export const TOUCH_TARGET = 48;

/** Single source of design tokens for the mobile app. */
export const theme = { colors, spacing, radii, typography } as const;

export type Theme = typeof theme;
export type TypographyVariant = keyof typeof typography;
