import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Icon, haptic, theme } from '@makhzan/mobile-core';

interface SheetProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  /** Fires once the close animation has finished. */
  onClosed?: () => void;
  children: ReactNode;
}

/**
 * Bottom sheet: springs up over a dimmed backdrop, follows the finger when dragged down,
 * dismisses on a swipe or a backdrop tap, and lifts above the keyboard.
 */
export function Sheet({ visible, title, subtitle, onClose, onClosed, children }: SheetProps) {
  const insets = useSafeAreaInsets();
  const [t] = useState(() => new Animated.Value(0));
  const [drag] = useState(() => new Animated.Value(0));
  const [mounted, setMounted] = useState(visible);
  const closeRef = useRef(onClose);
  const closedRef = useRef(onClosed);
  closeRef.current = onClose;
  closedRef.current = onClosed;

  // Mount before animating in (state adjusted during render, as React recommends).
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (visible) {
      drag.setValue(0);
      Animated.timing(t, { toValue: 1, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    } else {
      Animated.timing(t, { toValue: 0, duration: 240, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(({ finished }) => {
        if (finished) {
          setMounted(false);
          closedRef.current?.();
        }
      });
    }
  }, [visible, t, drag]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderMove: (_, g) => {
          if (g.dy > 0) drag.setValue(g.dy);
        },
        onPanResponderRelease: (_, g) => {
          if (g.dy > 110 || g.vy > 0.9) {
            haptic.tap();
            closeRef.current();
          } else {
            Animated.spring(drag, { toValue: 0, bounciness: 7, speed: 16, useNativeDriver: true }).start();
          }
        },
      }),
    [drag],
  );

  const slide = Animated.add(t.interpolate({ inputRange: [0, 1], outputRange: [640, 0] }), drag);

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(20,32,26,0.55)', opacity: t }]}>
        <Pressable accessibilityLabel={`Close ${title}`} style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        pointerEvents="box-none"
        style={{ flex: 1, justifyContent: 'flex-end' }}
      >
        <Animated.View
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8, transform: [{ translateY: slide }] }]}
        >
          <View {...pan.panHandlers} style={styles.dragZone}>
            <View style={styles.grab} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <AppText accessibilityRole="header" style={{ fontFamily: theme.fonts.display, fontSize: 26, lineHeight: 32 }}>
                  {title}
                </AppText>
                {subtitle ? <AppText variant="caption" muted>{subtitle}</AppText> : null}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={onClose}
                hitSlop={8}
                style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.9 : 1 }] })}
              >
                <Icon name="close" size={20} color={theme.colors.text} />
              </Pressable>
            </View>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ gap: 14, paddingTop: 6, paddingBottom: 4 }}
            style={{ maxHeight: 560 }}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Animated radio dot. */
function Radio({ on }: { on: boolean }) {
  const [v] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => {
    Animated.spring(v, { toValue: on ? 1 : 0, speed: 20, bounciness: 12, useNativeDriver: true }).start();
  }, [on, v]);
  return (
    <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: on ? theme.colors.primary : '#C9CEC4', alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: theme.colors.primary, transform: [{ scale: v }], opacity: v }} />
    </View>
  );
}

export interface Option<T extends string> {
  id: T;
  label: string;
  hint?: string;
  value?: string;
}

/** Single-choice list with an animated radio. */
export function OptionList<T extends string>({ options, value, onSelect }: { options: readonly Option<T>[]; value: T; onSelect: (id: T) => void }) {
  return (
    <View style={{ gap: 8 }}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={o.label}
            onPress={() => {
              haptic.select();
              onSelect(o.id);
            }}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 22, backgroundColor: on ? theme.colors.primarySoft : '#fff', borderWidth: 1.5, borderColor: on ? theme.colors.primary : 'transparent', transform: [{ scale: pressed ? 0.98 : 1 }] })}
          >
            <Radio on={on} />
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="label" style={{ fontSize: 16 }}>{o.label}</AppText>
              {o.hint ? <AppText variant="caption" muted>{o.hint}</AppText> : null}
            </View>
            {o.value ? <AppText variant="caption" style={{ fontWeight: '700', color: theme.colors.primary }}>{o.value}</AppText> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: theme.colors.background,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 6,
  },
  dragZone: { gap: 12, paddingBottom: 8 },
  grab: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: '#CFD3C9' },
});
