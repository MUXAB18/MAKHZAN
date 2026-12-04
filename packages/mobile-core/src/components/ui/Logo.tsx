import { Image, View, type StyleProp, type ViewStyle } from 'react-native';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const source = require('../../../assets/logo.webp') as number;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const markSource = require('../../../assets/logo-mark.png') as number;

/** The full Makhzan logo (mark and wordmark). */
export function Logo({ size = 120 }: { size?: number }) {
  return (
    <Image
      source={source}
      accessibilityLabel="Makhzan"
      resizeMode="contain"
      style={{ width: size, height: size, alignSelf: 'center' }}
    />
  );
}

/** The M-leaf-wheat mark alone, in a rounded ivory tile so it reads on dark green headers. */
export function LogoMark({ size = 36, style }: { size?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      accessibilityLabel="Makhzan"
      style={[{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: '#FEFDF9', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, style]}
    >
      <Image source={markSource} resizeMode="contain" style={{ width: size * 1.12, height: size * 1.12 }} />
    </View>
  );
}
