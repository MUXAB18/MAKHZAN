import { forwardRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { TOUCH_TARGET, theme } from '../../theme';
import { AppText } from './AppText';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string;
  hint?: string;
  /** Password mode: masks the text and adds a Show/Hide toggle. */
  secure?: boolean;
}

/** Labelled input with accessible error/hint text. Bind it with react-hook-form via `FormTextField`. */
export const TextField = forwardRef<ComponentRef<typeof TextInput>, TextFieldProps>(
  function TextField({ label, error, hint, secure = false, ...props }, ref) {
    const [hidden, setHidden] = useState(true);
    const [focused, setFocused] = useState(false);
    const describedBy = error ?? hint;

    return (
      <View style={styles.wrap}>
        <AppText variant="label">{label}</AppText>
        <View style={[styles.box, focused && styles.focused, Boolean(error) && styles.invalid]}>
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
              <AppText variant="label" style={{ color: theme.colors.primary }}>
                {hidden ? 'Show' : 'Hide'}
              </AppText>
            </Pressable>
          ) : null}
        </View>
        {error ? (
          <AppText
            variant="caption"
            accessibilityRole="alert"
            style={{ color: theme.colors.danger }}
          >
            {error}
          </AppText>
        ) : hint ? (
          <AppText variant="caption" muted>
            {hint}
          </AppText>
        ) : null}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  wrap: { gap: theme.spacing.xs },
  box: {
    minHeight: TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing.lg,
  },
  focused: { borderColor: theme.colors.primary },
  invalid: { borderColor: theme.colors.danger },
  input: { flex: 1, fontSize: 16, color: theme.colors.text, paddingVertical: theme.spacing.md },
  toggle: { paddingLeft: theme.spacing.md },
});
