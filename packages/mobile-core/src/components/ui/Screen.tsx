import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../../theme';

interface ScreenProps {
  children: ReactNode;
  /** Scrollable, keyboard-aware content (forms). Default: a plain padded view. */
  scroll?: boolean;
  /** Center content vertically (welcome, status screens). */
  centered?: boolean;
}

/** Page container: safe areas, consistent padding, and a max width on tablets. */
export function Screen({ children, scroll = false, centered = false }: ScreenProps) {
  const content = <View style={[styles.inner, centered && styles.centered]}>{children}</View>;
  return (
    <SafeAreaView style={styles.safe}>
      {scroll ? (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {content}
          </ScrollView>
        </KeyboardAvoidingView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  flex: { flex: 1 },
  scroll: { flexGrow: 1 },
  inner: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    padding: theme.spacing.xl,
    gap: theme.spacing.lg,
  },
  centered: { justifyContent: 'center' },
});
