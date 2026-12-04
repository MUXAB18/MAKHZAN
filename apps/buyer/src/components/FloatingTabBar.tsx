import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Icon, theme, type IconName } from '@makhzan/mobile-core';

const TABS: Record<string, { label: string; icon: IconName; dot?: boolean }> = {
  home: { label: 'Home', icon: 'home' },
  explore: { label: 'Explore', icon: 'search' },
  quotes: { label: 'Quotes', icon: 'doc', dot: true },
  orders: { label: 'Orders', icon: 'box' },
  profile: { label: 'Account', icon: 'user' },
};

const PAD = 8;
const BAR_HEIGHT = 72;
const INACTIVE = '#8FB3A0';

/** The subset of the bottom-tabs props this bar needs (no direct react-navigation dependency). */
interface TabBarProps {
  state: { index: number; routes: { key: string; name: string }[] };
  emitter: {
    emit: (e: { type: 'tabPress'; target: string; canPreventDefault: true }) => {
      defaultPrevented: boolean;
    };
  };
  navigateToTab: (routeKey: string) => void;
}

/**
 * Floating forest-green dock. An ivory "lens" springs between tabs, the active icon lifts and
 * fills, and every tab keeps a label so the destination is always clear.
 */
export function FloatingTabBar({ state, emitter, navigateToTab }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const [x] = useState(() => new Animated.Value(state.index));
  const slot = width > 0 ? (width - PAD * 2) / state.routes.length : 0;

  useEffect(() => {
    Animated.spring(x, { toValue: state.index, speed: 16, bounciness: 9, useNativeDriver: true }).start();
  }, [x, state.index]);

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) + 2 }]}>
      <View style={styles.pill} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <View pointerEvents="none" style={styles.sheen} />
        {slot > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.lens,
              {
                width: slot - 6,
                transform: [
                  {
                    translateX: x.interpolate({
                      inputRange: state.routes.map((_, i) => i),
                      outputRange: state.routes.map((_, i) => PAD + 3 + i * slot),
                    }),
                  },
                ],
              },
            ]}
          />
        ) : null}
        {state.routes.map((route, index) => {
          const tab = TABS[route.name];
          if (!tab) return null;
          return (
            <TabButton
              key={route.key}
              tab={tab}
              focused={state.index === index}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (state.index !== index && !event.defaultPrevented) navigateToTab(route.key);
              }}
            />
          );
        })}
      </View>
    </View>
  );
}

function TabButton({
  tab,
  focused,
  onPress,
}: {
  tab: { label: string; icon: IconName; dot?: boolean };
  focused: boolean;
  onPress: () => void;
}) {
  const [lift] = useState(() => new Animated.Value(focused ? 1 : 0));
  const [pulse] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.spring(lift, { toValue: focused ? 1 : 0, speed: 18, bounciness: 14, useNativeDriver: true }).start();
  }, [lift, focused]);

  useEffect(() => {
    if (!tab.dot) return;
    const loop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, tab.dot]);

  const color = focused ? theme.colors.primary : INACTIVE;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={tab.label}
      accessibilityState={{ selected: focused }}
      onPress={onPress}
      style={styles.tab}
    >
      <Animated.View
        style={{
          alignItems: 'center',
          transform: [
            { translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -1] }) },
            { scale: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.14] }) },
          ],
        }}
      >
        <Icon name={tab.icon} size={24} filled={focused} color={color} />
        {tab.dot && !focused ? (
          <>
            <Animated.View
              style={[
                styles.dotRing,
                {
                  opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
                  transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] }) }],
                },
              ]}
            />
            <View style={styles.dot} />
          </>
        ) : null}
      </Animated.View>
      <AppText style={{ fontSize: 11, lineHeight: 14, fontWeight: focused ? '700' : '600', color }}>
        {tab.label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16 },
  pill: {
    height: BAR_HEIGHT,
    borderRadius: BAR_HEIGHT / 2,
    paddingHorizontal: PAD,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primary,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    ...theme.shadows.float,
  },
  /** Soft inner highlight along the top edge for a glassy, raised feel. */
  sheen: {
    position: 'absolute',
    top: 0,
    left: 28,
    right: 28,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  lens: {
    position: 'absolute',
    left: 0,
    top: 6,
    bottom: 6,
    borderRadius: (BAR_HEIGHT - 12) / 2,
    backgroundColor: theme.colors.background,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  tab: { flex: 1, height: BAR_HEIGHT - 12, alignItems: 'center', justifyContent: 'center', gap: 2 },
  dot: {
    position: 'absolute',
    top: -1,
    right: -4,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: theme.colors.accent,
    borderWidth: 1.5,
    borderColor: theme.colors.primary,
  },
  dotRing: {
    position: 'absolute',
    top: -1,
    right: -4,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: theme.colors.accent,
  },
});
