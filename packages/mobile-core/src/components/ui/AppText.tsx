import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';
import { theme, type TypographyVariant } from '../../theme';
import { sansForWeight } from '../../theme/fonts';

interface AppTextProps extends TextProps {
  variant?: TypographyVariant;
  muted?: boolean;
  center?: boolean;
}

/**
 * All app text. Resolves the right Inter file for the requested weight (custom fonts have one
 * family per weight); an explicit fontFamily (e.g. the display serif) is kept as is.
 */
export function AppText({
  variant = 'body',
  muted = false,
  center = false,
  style,
  ...props
}: AppTextProps) {
  const merged: TextStyle = StyleSheet.flatten([
    theme.typography[variant],
    { color: muted ? theme.colors.textMuted : theme.colors.text },
    center && { textAlign: 'center' as const },
    style,
  ]) as TextStyle;
  const { fontWeight, fontFamily, ...rest } = merged;
  return (
    <Text
      {...props}
      style={[rest, { fontFamily: fontFamily ?? sansForWeight(fontWeight) }]}
    />
  );
}
