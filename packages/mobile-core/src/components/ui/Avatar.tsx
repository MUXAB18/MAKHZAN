import { View } from 'react-native';
import { theme } from '../../theme';
import { AppText } from './AppText';

export function Avatar({
  initials,
  size = 46,
  gold,
}: {
  initials: string;
  size?: number;
  gold?: boolean;
}) {
  return (
    <View
      accessible={false}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: gold ? theme.colors.accent : theme.colors.primary,
      }}
    >
      <AppText
        style={{
          fontFamily: theme.fonts.display,
          fontWeight: '700',
          fontSize: size * 0.34,
          color: gold ? '#3A2A05' : theme.colors.onPrimary,
        }}
      >
        {initials}
      </AppText>
    </View>
  );
}
