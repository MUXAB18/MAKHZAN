import { designTokens } from '@makhzan/shared';

const { forest, gold, brand, danger, success, canvas, ink, muted, neutral } = designTokens.colors;

/** Semantic colors for React Native, derived from the shared tokens (change the palette in @makhzan/shared). */
export const colors = {
  primary: forest[800],
  primaryPressed: forest[900],
  primarySoft: brand[100],
  accent: gold[500],
  background: canvas,
  surface: neutral[0],
  border: neutral[200],
  text: ink,
  textMuted: muted,
  danger: danger[700],
  dangerSoft: danger[50],
  success: success[700],
  successSoft: success[50],
  onPrimary: neutral[0],
} as const;
