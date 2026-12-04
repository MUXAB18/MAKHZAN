import { Children, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, FadeInUp, theme } from '@makhzan/mobile-core';

interface PageProps {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  /** Extra space at the bottom so content clears the floating bar. */
  bottomSpace?: number;
}

/** Scrolling ivory page with a serif title, safe-area aware. */
export function Page({ title, subtitle, children, bottomSpace = 130 }: PageProps) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={{
        paddingTop: insets.top + 12,
        paddingBottom: bottomSpace,
        paddingHorizontal: 20,
        gap: 14,
      }}
      showsVerticalScrollIndicator={false}
    >
      {title ? (
        <View style={{ gap: 2 }}>
          <AppText variant="display" accessibilityRole="header" style={styles.title}>
            {title}
          </AppText>
          {subtitle ? <AppText muted>{subtitle}</AppText> : null}
        </View>
      ) : null}
      {Children.toArray(children).map((child, i) => (
        <FadeInUp key={i} index={i + 1}>
          {child}
        </FadeInUp>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: theme.colors.background },
  title: { fontFamily: theme.fonts.display },
});
