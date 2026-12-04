import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { haptic } from './haptics';

/** Entrance: fades in while rising 18px. `index` staggers siblings (60ms each). */
export function FadeInUp({
  children,
  index = 0,
  style,
}: {
  children: ReactNode;
  index?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      if (reduce) return v.setValue(1);
      Animated.timing(v, {
        toValue: 1,
        duration: 520,
        delay: Math.min(index, 8) * 60,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    });
    return () => {
      cancelled = true;
    };
  }, [v, index]);
  return (
    <Animated.View
      style={[
        style,
        { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Spring scale for press feedback. Returns the animated value and press handlers. */
export function usePressScale(to = 0.96) {
  const [scale] = useState(() => new Animated.Value(1));
  const run = (value: number) =>
    Animated.spring(scale, { toValue: value, speed: 40, bounciness: 6, useNativeDriver: true }).start();
  return { scale, onPressIn: () => run(to), onPressOut: () => run(1) };
}

/** Width fill from 0 to `progress` (0..1), used for route lines and time bars. */
export function useGrow(progress: number, delay = 200) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(v, {
      toValue: progress,
      duration: 900,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [v, progress, delay]);
  return v;
}

/** Endless gentle bob (and optional tilt) for hero art. Native driver; each instance drifts on its own period. */
export function Float({
  children,
  amplitude = 8,
  tilt = 0,
  duration = 2600,
  delay = 0,
  style,
}: {
  children: ReactNode;
  amplitude?: number;
  tilt?: number;
  duration?: number;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const run = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration, delay, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    run.start();
    return () => run.stop();
  }, [v, duration, delay]);
  return (
    <Animated.View
      style={[
        style,
        {
          transform: [
            { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-amplitude / 2, amplitude / 2] }) },
            { rotate: v.interpolate({ inputRange: [0, 1], outputRange: [`${-tilt}deg`, `${tilt}deg`] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Springs in from small with overshoot. */
export function Pop({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.sequence([
      Animated.delay(delay),
      Animated.spring(v, { toValue: 1, stiffness: 200, damping: 10, mass: 0.8, useNativeDriver: true }),
    ]).start();
  }, [v, delay]);
  return (
    <Animated.View style={[style, { opacity: v.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** A small nudge to the right on a loop, used on call-to-action arrows. */
export function Nudge({ children, distance = 5 }: { children: ReactNode; distance?: number }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const run = Animated.loop(
      Animated.sequence([
        Animated.delay(900),
        Animated.timing(v, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(v, { toValue: 0, stiffness: 180, damping: 7, useNativeDriver: true }),
      ]),
    );
    run.start();
    return () => run.stop();
  }, [v]);
  return <Animated.View style={{ transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, distance] }) }] }}>{children}</Animated.View>;
}

/** Words rise in one after another. Good for headlines. */
export function RiseWords({ text, style, delay = 0, step = 70 }: { text: string; style?: StyleProp<import('react-native').TextStyle>; delay?: number; step?: number }) {
  const words = text.split(' ');
  const [vals] = useState(() => words.map(() => new Animated.Value(0)));
  useEffect(() => {
    Animated.sequence([
      Animated.delay(delay),
      Animated.stagger(step, vals.map((v) => Animated.timing(v, { toValue: 1, duration: 480, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }))),
    ]).start();
  }, [vals, delay, step]);
  return (
    <Animated.View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
      {words.map((w, i) => (
        <Animated.Text
          key={i}
          style={[style, { opacity: vals[i]!, transform: [{ translateY: vals[i]!.interpolate({ inputRange: [0, 1], outputRange: [26, 0] }) }] }]}
        >
          {w}
          {i < words.length - 1 ? ' ' : ''}
        </Animated.Text>
      ))}
    </Animated.View>
  );
}

/** Left-right shake. Call `run()` when something is wrong. */
export function useShake() {
  const [v] = useState(() => new Animated.Value(0));
  const run = () =>
    Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 60, useNativeDriver: true }),
      Animated.timing(v, { toValue: -1, duration: 90, useNativeDriver: true }),
      Animated.timing(v, { toValue: 0.6, duration: 80, useNativeDriver: true }),
      Animated.timing(v, { toValue: -0.3, duration: 70, useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 60, useNativeDriver: true }),
    ]).start();
  return { run, style: { transform: [{ translateX: v.interpolate({ inputRange: [-1, 1], outputRange: [-9, 9] }) }] } };
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Drop-in `Pressable` that springs down on touch and gives a light tap. Layout styles stay on the pressable itself. */
export function PressableScale({
  style,
  onPress,
  onPressIn,
  onPressOut,
  scaleTo = 0.96,
  quiet,
  ...rest
}: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; scaleTo?: number; quiet?: boolean }) {
  const press = usePressScale(scaleTo);
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => {
        press.onPressIn();
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        press.onPressOut();
        onPressOut?.(e);
      }}
      onPress={
        onPress
          ? (e) => {
              if (!quiet) haptic.tap();
              onPress(e);
            }
          : undefined
      }
      style={[style, { transform: [{ scale: press.scale }] }]}
    />
  );
}

/** Soft pulsing placeholder block shown while data loads. */
export function Skeleton({ height = 16, width = '100%', radius = 12, style }: { height?: number; width?: number | `${number}%`; radius?: number; style?: StyleProp<ViewStyle> }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const run = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    run.start();
    return () => run.stop();
  }, [v]);
  return (
    <Animated.View
      style={[
        { height, width, borderRadius: radius, backgroundColor: '#E4E7DE', opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }) },
        style,
      ]}
    />
  );
}

/** A list of card-shaped skeletons: use instead of "Loading…" text. */
export function SkeletonList({ count = 3, height = 104 }: { count?: number; height?: number }) {
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Loading" style={{ gap: 12 }}>
      {Array.from({ length: count }, (_, i) => (
        <FadeInUp key={i} index={i}>
          <View style={{ height, borderRadius: 28, backgroundColor: '#fff', padding: 16, gap: 10, justifyContent: 'center' }}>
            <Skeleton height={16} width="55%" />
            <Skeleton height={12} width="85%" />
            <Skeleton height={12} width="40%" />
          </View>
        </FadeInUp>
      ))}
    </View>
  );
}
