import { useRouter } from 'expo-router';
import { Pressable } from 'react-native';
import { Icon, theme } from '@makhzan/mobile-core';

/** Round white back button for detail screens. */
export function BackButton({ glass }: { glass?: boolean }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Go back"
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/home' as never))}
      style={{
        width: 46,
        height: 46,
        borderRadius: 23,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: glass ? 'rgba(255,255,255,0.85)' : theme.colors.surface,
        ...theme.shadows.card,
      }}
    >
      <Icon name="back" size={30} color={theme.colors.primary} />
    </Pressable>
  );
}
