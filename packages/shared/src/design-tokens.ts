/**
 * Platform-neutral design tokens (plain data, no React, no DOM). Web consumes them through
 * @makhzan/ui (generated Tailwind theme); mobile builds its StyleSheet theme from the same values.
 */
export const designTokens = {
  colors: {
    /**
     * Makhzan identity. Change the palette HERE: web gets it through the generated Tailwind theme
     * (@makhzan/ui/theme.css) and mobile builds its StyleSheet theme from the same values.
     * Primary: deep agricultural green · Accent: harvest gold · Canvas: warm off-white ·
     * Ink: dark charcoal · Muted: grey-green.
     */
    brand: {
      50: '#eef4ef',
      100: '#dce9df',
      500: '#3f7f5a',
      600: '#2e6847',
      700: '#1f6644',
      900: '#103a28',
    },
    forest: { 700: '#1f6644', 800: '#174d35', 900: '#103a28', 950: '#0a2619' },
    leaf: { 400: '#8cc63f', 500: '#6aa81f' },
    gold: { 400: '#e6b95f', 500: '#d9a441' },
    danger: { 50: '#fef2f2', 600: '#dc2626', 700: '#b91c1c' },
    success: { 50: '#f0fdf4', 600: '#16a34a', 700: '#15803d' },
    warning: { 50: '#fffbeb', 600: '#d97706', 700: '#b45309' },
    neutral: {
      0: '#ffffff',
      50: '#f8fafc',
      200: '#e2e8f0',
      500: '#64748b',
      600: '#475569',
      900: '#0f172a',
    },
    /** Page background behind white cards. */
    canvas: '#f7f8f4',
    /** Body text and headings. */
    ink: '#202820',
    /** Secondary text, placeholders, helper copy. */
    muted: '#718078',
  },
} as const;

export type DesignTokens = typeof designTokens;
