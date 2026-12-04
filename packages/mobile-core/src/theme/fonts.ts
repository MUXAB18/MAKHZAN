import {
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from '@expo-google-fonts/bricolage-grotesque';
import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
} from '@expo-google-fonts/poppins';

/**
 * Brand typography, one place to change it.
 * - Display (headlines, prices): Bricolage Grotesque ExtraBold, the closest free match to a heavy
 *   display grotesque like Santrio. To use Santrio itself, add its licensed .otf files and map them
 *   here (see docs/DEVELOPMENT.md).
 * - Interface text: Poppins.
 * To switch interface text to Roboto, install `@expo-google-fonts/roboto` and edit `SANS` here.
 */
export const fontAssets = {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
};

export const SANS = {
  regular: 'Poppins_400Regular',
  medium: 'Poppins_500Medium',
  semibold: 'Poppins_600SemiBold',
  bold: 'Poppins_700Bold',
} as const;

export const DISPLAY = {
  bold: 'BricolageGrotesque_700Bold',
  extraBold: 'BricolageGrotesque_800ExtraBold',
} as const;

/** Picks the font file for a CSS-style fontWeight (custom fonts need one family per weight). */
export function sansForWeight(weight: string | number | undefined): string {
  const w = Number(weight ?? 400);
  if (w >= 700) return SANS.bold;
  if (w >= 600) return SANS.semibold;
  if (w >= 500) return SANS.medium;
  return SANS.regular;
}
