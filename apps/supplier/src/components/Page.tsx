import { Children, type ReactNode } from 'react';
import { Animated, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, FadeInUp, theme } from '@makhzan/mobile-core';

interface PageProps {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  /** Extra space at the bottom so content clears the floating bar. */
  bottomSpace?: number;
  /** Receives the scroll offset, for parallax and collapsing headers. */
  scrollY?: Animated.Value;
  /** Rendered above the scrolling content (sticky headers). */
  overlay?: ReactNode;
  /** Pull-to-refresh: pass the query's `refetch` and `isRefetching`. */
  refresh?: { refreshing: boolean; onRefresh: () => void };
}

/** Scrolling ivory page with a serif title, safe-area aware. */
export function Page({ title, subtitle, children, bottomSpace = 130, scrollY, overlay, refresh }: PageProps) {
  const insets = useSafeAreaInsets();
  const onScroll = scrollY
    ? Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })
    : undefined;
  return (
    <View style={styles.flex}>
    <Animated.ScrollView
      style={styles.flex}
      onScroll={onScroll}
      scrollEventThrottle={16}
      contentContainerStyle={{
        paddingTop: insets.top + 12,
        paddingBottom: bottomSpace,
        paddingHorizontal: 20,
        gap: 14,
      }}
      showsVerticalScrollIndicator={false}
      refreshControl={
        refresh ? (
          <RefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} tintColor={theme.colors.primary} colors={[theme.colors.primary]} />
        ) : undefined
      }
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
    </Animated.ScrollView>
    {overlay}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: theme.colors.background },
  title: { fontFamily: theme.fonts.display },
});
