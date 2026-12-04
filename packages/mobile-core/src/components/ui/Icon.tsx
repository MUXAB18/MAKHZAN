import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

type IonName = ComponentProps<typeof Ionicons>['name'];

/** Our icon vocabulary -> [outline, filled] Ionicons glyphs. */
const GLYPHS = {
  home: ['home-outline', 'home'],
  search: ['search-outline', 'search'],
  doc: ['document-text-outline', 'document-text'],
  box: ['cube-outline', 'cube'],
  user: ['person-outline', 'person'],
  chat: ['chatbubble-ellipses-outline', 'chatbubble-ellipses'],
  back: ['chevron-back', 'chevron-back'],
  next: ['chevron-forward', 'chevron-forward'],
  heart: ['heart-outline', 'heart'],
  check: ['checkmark', 'checkmark'],
  clock: ['time-outline', 'time'],
  filter: ['options-outline', 'options'],
  close: ['close', 'close'],
  plus: ['add', 'add'],
  minus: ['remove', 'remove'],
  pin: ['location-outline', 'location'],
  bell: ['notifications-outline', 'notifications'],
  ship: ['boat-outline', 'boat'],
  send: ['send', 'send'],
  shield: ['shield-checkmark-outline', 'shield-checkmark'],
  star: ['star-outline', 'star'],
  swap: ['swap-vertical-outline', 'swap-vertical'],
  share: ['share-outline', 'share'],
  time: ['time-outline', 'time'],
  download: ['download-outline', 'download'],
  card: ['card-outline', 'card'],
  business: ['business-outline', 'business'],
  globe: ['globe-outline', 'globe'],
  help: ['help-circle-outline', 'help-circle'],
  logout: ['log-out-outline', 'log-out'],
  people: ['people-outline', 'people'],
  eye: ['eye-outline', 'eye'],
  eyeOff: ['eye-off-outline', 'eye-off'],
  mail: ['mail-outline', 'mail'],
  lock: ['lock-closed-outline', 'lock-closed'],
  phone: ['call-outline', 'call'],
  alert: ['alert', 'alert'],
  info: ['information', 'information'],
  key: ['key-outline', 'key'],
  warning: ['warning-outline', 'warning'],
  wifi: ['cloud-offline-outline', 'cloud-offline'],
  compass: ['compass-outline', 'compass'],
  refresh: ['refresh', 'refresh'],
  attach: ['attach-outline', 'attach'],
} as const satisfies Record<string, readonly [IonName, IonName]>;

export type IconName = keyof typeof GLYPHS;

/** Vector icon (Ionicons). Decorative: hidden from screen readers. */
export function Icon({
  name,
  size = 22,
  color,
  filled = false,
}: {
  name: IconName;
  size?: number;
  color: string;
  filled?: boolean;
}) {
  return (
    <Ionicons
      accessible={false}
      importantForAccessibility="no"
      name={GLYPHS[name][filled ? 1 : 0]}
      size={size}
      color={color}
    />
  );
}
