import { Image } from 'react-native';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const source = require('../../../assets/logo.webp') as number;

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
