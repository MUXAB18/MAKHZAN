import { forwardRef, useEffect, useState, type ComponentRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { TOUCH_TARGET, theme } from '../../theme';
import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { haptic } from './haptics';
import { useShake } from './motion';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string;
  hint?: string;
  /** Password mode: masks the text and adds an eye toggle. */
  secure?: boolean;
  /** Leading icon. */
  icon?: IconName;
}

/** Labelled input with accessible error/hint text. Bind it with react-hook-form via `FormTextField`. */
export const TextField = forwardRef<ComponentRef<typeof TextInput>, TextFieldProps>(
  function TextField({ label, error, hint, secure = false, icon, ...props }, ref) {
    const [hidden, setHidden] = useState(true);
    const [focused, setFocused] = useState(false);
    const [halo] = useState(() => new Animated.Value(0));
    const [pop] = useState(() => new Animated.Value(1));
    const shake = useShake();
    useEffect(() => {
      Animated.timing(halo, { toValue: focused ? 1 : 0, duration: 200, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
      if (focused) {
        pop.setValue(0.7);
        Animated.spring(pop, { toValue: 1, stiffness: 300, damping: 9, useNativeDriver: true }).start();
      }
    }, [focused, halo, pop]);
    useEffect(() => {
      if (error) {
        shake.run();
        haptic.error();
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [error]);
    const describedBy = error ?? hint;
    const tint = error ? theme.colors.danger : focused ? theme.colors.primary : theme.colors.textMuted;

    return (
      <Animated.View style={[styles.wrap, shake.style]}>
        <AppText variant="label" style={{ fontSize: 13 }}>{label}</AppText>
        <View style={[styles.ring, Boolean(error) && styles.ringInvalid]}>
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.ringFocused, { borderRadius: 20, opacity: halo }]} />
          <View style={[styles.box, focused && styles.focused, Boolean(error) && styles.invalid]}>
            {icon ? <Animated.View style={{ transform: [{ scale: pop }] }}><Icon name={icon} size={20} color={tint} /></Animated.View> : null}
            <TextInput
              ref={ref}
              accessibilityLabel={label}
              accessibilityHint={describedBy}
              placeholderTextColor={theme.colors.textMuted}
              style={styles.input}
              secureTextEntry={secure && hidden}
              autoCapitalize={secure ? 'none' : props.autoCapitalize}
              autoCorrect={secure ? false : props.autoCorrect}
              {...props}
              onFocus={(e) => {
                setFocused(true);
                props.onFocus?.(e);
              }}
              onBlur={(e) => {
                setFocused(false);
                props.onBlur?.(e);
              }}
            />
            {secure ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
                onPress={() => setHidden((h) => !h)}
                hitSlop={8}
                style={styles.toggle}
              >
                <Icon name={hidden ? 'eye' : 'eyeOff'} size={22} color={theme.colors.textMuted} />
              </Pressable>
            ) : null}
          </View>
        </View>
        {error ? (
          <AppText variant="caption" accessibilityRole="alert" style={{ color: theme.colors.danger }}>
            {error}
          </AppText>
        ) : hint ? (
          <AppText variant="caption" muted>
            {hint}
          </AppText>
        ) : null}
      </Animated.View>
    );
  },
);

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  /** Soft halo that appears around the focused field. */
  ring: { borderRadius: 20, padding: 3, borderWidth: 0 },
  ringFocused: { backgroundColor: theme.colors.primarySoft },
  ringInvalid: { backgroundColor: theme.colors.dangerSoft },
  box: {
    minHeight: TOUCH_TARGET + 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    borderRadius: 17,
    backgroundColor: theme.colors.surface,
    paddingHorizontal: 16,
  },
  focused: { borderColor: theme.colors.primary },
  invalid: { borderColor: theme.colors.danger },
  input: {
    flex: 1,
    fontSize: 16,
    color: theme.colors.text,
    paddingVertical: theme.spacing.md,
    fontFamily: theme.fonts.sans,
  },
  toggle: { paddingLeft: 4 },
});
