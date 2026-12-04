import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Icon, haptic, theme, type IconName } from '@makhzan/mobile-core';
import { useT, type Key } from '../state/i18n';

interface TabDef {
  label: Key;
  icon: IconName;
  dot?: boolean;
}

const TABS: Record<string, TabDef> = {
  home: { label: 'tab.home', icon: 'home' },
  explore: { label: 'tab.explore', icon: 'search' },
  quotes: { label: 'tab.quotes', icon: 'doc', dot: true },
  orders: { label: 'tab.orders', icon: 'box' },
  profile: { label: 'tab.account', icon: 'user' },
};

const BAR_HEIGHT = 66;
const BAR_PAD = 6;
const INACTIVE = '#8FB3A0';
const INK = '#0F3D2B';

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
 * The harbour dock. A deep-green bar with one gold pill that glides under the active tab on a
 * spring. Everything that moves (pill, icon pop, label fade, beacon) runs on the native driver,
 * so tab switches never touch the JS thread and stay smooth even while the next screen mounts.
 */
export function FloatingTabBar({ state, emitter, navigateToTab }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const t = useT();
  const [barW, setBarW] = useState(0);
  const [pos] = useState(() => new Animated.Value(state.index));
  const tabs = state.routes.filter((r) => TABS[r.name]);
  const slot = barW > 0 ? (barW - BAR_PAD * 2) / tabs.length : 0;

  useEffect(() => {
    Animated.spring(pos, { toValue: state.index, stiffness: 260, damping: 22, mass: 0.9, useNativeDriver: true }).start();
  }, [state.index, pos]);

  const onLayout = (e: LayoutChangeEvent) => setBarW(e.nativeEvent.layout.width);

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) + 2 }]}>
      <View style={styles.bar} onLayout={onLayout}>
        <View pointerEvents="none" style={styles.sheen} />
        {slot > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.pill,
              {
                width: slot - 6,
                left: BAR_PAD + 3,
                transform: [{ translateX: pos.interpolate({ inputRange: tabs.map((_, i) => i), outputRange: tabs.map((_, i) => i * slot) }) }],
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
              label={t(tab.label)}
              focused={state.index === index}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (state.index !== index && !event.defaultPrevented) {
                  haptic.land();
                  navigateToTab(route.key);
                }
              }}
            />
          );
        })}
      </View>
    </View>
  );
}

function TabButton({ tab, label, focused, onPress }: { tab: TabDef; label: string; focused: boolean; onPress: () => void }) {
  const [on] = useState(() => new Animated.Value(focused ? 1 : 0));
  const [pop] = useState(() => new Animated.Value(1));
  const [pulse] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(on, { toValue: focused ? 1 : 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    if (focused) {
      pop.setValue(0.8);
      Animated.spring(pop, { toValue: 1, stiffness: 320, damping: 12, mass: 0.7, useNativeDriver: true }).start();
    }
  }, [focused, on, pop]);

  useEffect(() => {
    if (!tab.dot) return;
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [pulse, tab.dot]);

  const off = on.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const lift = on.interpolate({ inputRange: [0, 1], outputRange: [0, -1] });
  const text = { fontSize: 10.5, lineHeight: 13, fontWeight: '800' as const };

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
      onPress={onPress}
      style={styles.tab}
    >
      <Animated.View style={{ alignItems: 'center', gap: 3, transform: [{ translateY: lift }, { scale: pop }] }}>
        <View style={{ width: 24, height: 24 }}>
          <Animated.View style={{ position: 'absolute', opacity: off }}>
            <Icon name={tab.icon} size={24} color={INACTIVE} />
          </Animated.View>
          <Animated.View style={{ opacity: on }}>
            <Icon name={tab.icon} size={24} filled color={INK} />
          </Animated.View>
          {tab.dot && !focused ? (
            <>
              <Animated.View style={[styles.dotRing, { opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] }) }] }]} />
              <View style={styles.dot} />
            </>
          ) : null}
        </View>
        <View>
          <Animated.View style={{ opacity: off }}>
            <AppText numberOfLines={1} style={[text, { color: INACTIVE }]}>{label}</AppText>
          </Animated.View>
          <Animated.View style={{ position: 'absolute', left: 0, right: 0, alignItems: 'center', opacity: on }}>
            <AppText numberOfLines={1} style={[text, { color: INK }]}>{label}</AppText>
          </Animated.View>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16 },
  bar: {
    height: BAR_HEIGHT,
    borderRadius: BAR_HEIGHT / 2,
    paddingHorizontal: BAR_PAD,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primary,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    ...theme.shadows.float,
  },
  /** Soft inner highlight along the top edge for a glassy, raised feel. */
  sheen: { position: 'absolute', top: 0, left: 30, right: 30, height: 1, backgroundColor: 'rgba(255,255,255,0.22)' },
  pill: {
    position: 'absolute',
    top: 6,
    height: BAR_HEIGHT - 14,
    borderRadius: (BAR_HEIGHT - 14) / 2,
    backgroundColor: theme.colors.accent,
    shadowColor: theme.colors.accent,
    shadowOpacity: 0.45,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  tab: { flex: 1, height: BAR_HEIGHT - 8, alignItems: 'center', justifyContent: 'center' },
  dot: {
    position: 'absolute',
    top: -2,
    right: -4,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: theme.colors.accent,
    borderWidth: 1.5,
    borderColor: theme.colors.primary,
  },
  dotRing: { position: 'absolute', top: -2, right: -4, width: 9, height: 9, borderRadius: 5, backgroundColor: theme.colors.accent },
});
