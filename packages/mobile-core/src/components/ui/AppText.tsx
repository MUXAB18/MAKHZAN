import { Text, type TextProps } from 'react-native';
import { theme, type TypographyVariant } from '../../theme';

interface AppTextProps extends TextProps {
  variant?: TypographyVariant;
  muted?: boolean;
  center?: boolean;
}

export function AppText({
  variant = 'body',
  muted = false,
  center = false,
  style,
  ...props
}: AppTextProps) {
  return (
    <Text
      {...props}
      style={[
        theme.typography[variant],
        { color: muted ? theme.colors.textMuted : theme.colors.text },
        center && { textAlign: 'center' },
        style,
      ]}
    />
  );
}
