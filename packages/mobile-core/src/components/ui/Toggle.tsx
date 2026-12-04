import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable } from 'react-native';
import { theme } from '../../theme';
import { haptic } from './haptics';

const W = 54;
const H = 32;
const PAD = 3;
const THUMB = H - PAD * 2;
const STRETCH = 8;

interface Props {
  value: boolean;
  onValueChange: (v: boolean) => void;
  accessibilityLabel?: string;
  disabled?: boolean;
}

/**
 * Makhzan switch. A deep-green track with a gold glow when on; the thumb stretches under your
 * finger and springs across, with a rigid click as it turns on (a lighter one turning off).
 */
export function Toggle({ value, onValueChange, accessibilityLabel, disabled }: Props) {
  const [pos] = useState(() => new Animated.Value(value ? 1 : 0));
  const [grip] = useState(() => new Animated.Value(0));
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    Animated.spring(pos, { toValue: value ? 1 : 0, speed: 20, bounciness: 9, useNativeDriver: false }).start();
  }, [value, pos]);

  const grab = (to: number) =>
    Animated.timing(grip, { toValue: to, duration: to ? 90 : 160, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();

  const travel = W - THUMB - PAD * 2;
  const stretch = grip.interpolate({ inputRange: [0, 1], outputRange: [0, STRETCH] });
  const left = Animated.subtract(pos.interpolate({ inputRange: [0, 1], outputRange: [PAD, PAD + travel] }), Animated.multiply(pos, stretch));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      hitSlop={8}
      onPressIn={() => {
        haptic.press();
        grab(1);
      }}
      onPressOut={() => grab(0)}
      onPress={() => {
        value ? haptic.off() : haptic.on();
        onValueChange(!value);
      }}
      style={{ opacity: disabled ? 0.5 : 1 }}
    >
      <Animated.View
        style={{
          width: W,
          height: H,
          borderRadius: H / 2,
          justifyContent: 'center',
          backgroundColor: pos.interpolate({ inputRange: [0, 1], outputRange: ['#D5DBD0', theme.colors.primary] }),
          shadowColor: theme.colors.accent,
          shadowOpacity: pos.interpolate({ inputRange: [0, 1], outputRange: [0, 0.55] }) as unknown as number,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 2 },
        }}
      >
        <Animated.View
          style={{
            position: 'absolute',
            top: PAD,
            left,
            width: Animated.add(THUMB, stretch),
            height: THUMB,
            borderRadius: THUMB / 2,
            backgroundColor: pos.interpolate({ inputRange: [0, 1], outputRange: ['#FFFFFF', theme.colors.accent] }),
            shadowColor: '#0B2A1D',
            shadowOpacity: 0.28,
            shadowRadius: 3,
            shadowOffset: { width: 0, height: 2 },
          }}
        />
      </Animated.View>
    </Pressable>
  );
}
