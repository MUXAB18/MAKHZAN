import * as Haptics from 'expo-haptics';

/** Tactile feedback. Never throws: devices without a haptic engine just stay silent. */
const safe = (run: () => Promise<void>) => () => {
  run().catch(() => undefined);
};
const impact = (style: Haptics.ImpactFeedbackStyle) => () => Haptics.impactAsync(style);
const later = (ms: number, fn: () => void) => setTimeout(fn, ms);

const light = safe(impact(Haptics.ImpactFeedbackStyle.Light));
const medium = safe(impact(Haptics.ImpactFeedbackStyle.Medium));
const rigid = safe(impact(Haptics.ImpactFeedbackStyle.Rigid));
const soft = safe(impact(Haptics.ImpactFeedbackStyle.Soft));
const heavy = safe(impact(Haptics.ImpactFeedbackStyle.Heavy));

export const haptic = {
  /** A light tap: buttons and cards. */
  tap: light,
  /** A selection tick: chips, segmented controls, chart scrubbing. */
  select: safe(() => Haptics.selectionAsync()),
  /** Finger lands on a control. */
  press: soft,
  /** A firm press: primary actions. */
  firm: medium,
  /** A switch turning on: a crisp rigid click followed by a soft settle, like iOS. */
  on: () => {
    rigid();
    later(55, soft);
  },
  /** A switch turning off: one lighter click. */
  off: light,
  /** A tab landing: firm click plus a tick. */
  land: () => {
    medium();
    later(45, light);
  },
  /** A confirmation: quote accepted, message sent. */
  success: safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  /** A warning buzz: validation or network errors. */
  error: safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
  /** A heavy thud for destructive or major moments. */
  heavy,
};
