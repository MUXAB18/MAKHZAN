import { useState } from 'react';
import { Animated, Pressable } from 'react-native';
import { Icon, theme } from '@makhzan/mobile-core';

/** Frosted heart that pops when toggled. Position it with `style`. */
export function SaveButton({ style }: { style?: object }) {
  const [on, setOn] = useState(false);
  const [pop] = useState(() => new Animated.Value(1));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={on ? 'Remove from saved' : 'Save product'}
      accessibilityState={{ selected: on }}
      onPress={() => {
        setOn((x) => !x);
        pop.setValue(0.6);
        Animated.spring(pop, { toValue: 1, speed: 14, bounciness: 18, useNativeDriver: true }).start();
      }}
      style={[
        {
          position: 'absolute',
          top: 8,
          right: 8,
          width: 42,
          height: 42,
          borderRadius: 21,
          backgroundColor: 'rgba(255,255,255,0.92)',
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      <Animated.View style={{ transform: [{ scale: pop }] }}>
        <Icon name="heart" size={21} filled={on} color={on ? '#D64545' : theme.colors.primary} />
      </Animated.View>
    </Pressable>
  );
}
