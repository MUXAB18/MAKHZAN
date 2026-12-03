import { Link as RouterLink, type Href } from 'expo-router';
import { StyleSheet } from 'react-native';
import { theme } from '../../theme';

export function TextLink({ href, children }: { href: Href; children: string }) {
  return (
    <RouterLink href={href} accessibilityRole="link" style={styles.link}>
      {children}
    </RouterLink>
  );
}

const styles = StyleSheet.create({
  link: {
    color: theme.colors.primary,
    fontWeight: '600',
    fontSize: 15,
    paddingVertical: theme.spacing.sm,
  },
});
