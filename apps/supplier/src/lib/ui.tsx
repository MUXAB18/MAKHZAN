import { AppText, Button, SkeletonList, StateView, Surface, theme } from '@makhzan/mobile-core';
import type { OrderStatus, QuotationStatus } from '@makhzan/mobile-core';

export const ORDER_STAGES = ['Preparing', 'Shipped', 'Delivered'] as const;

/** Index into ORDER_STAGES for an order status. */
export const stageOf = (s: OrderStatus) => (s === 'PREPARING' ? 0 : s === 'IN_TRANSIT' ? 1 : 2);

export const QUOTE_LABEL: Record<QuotationStatus, string> = {
  REQUESTED: 'New',
  QUOTED: 'Quoted',
  ACCEPTED: 'Won',
  DECLINED: 'Declined',
  CANCELLED: 'Withdrawn',
  EXPIRED: 'Expired',
};

export const isClosed = (s: QuotationStatus) => ['ACCEPTED', 'DECLINED', 'CANCELLED', 'EXPIRED'].includes(s);

export const shortName = (name: string) => name.split(',')[0]!;

/** Loading placeholder: pulsing card skeletons instead of text. */
export function Loader({ count = 3 }: { text?: string; count?: number }) {
  return <SkeletonList count={count} />;
}

/** Shown when a request fails: lets the user retry. */
export function Failed({ onRetry, what = 'this' }: { onRetry: () => void; what?: string }) {
  return (
    <Surface style={{ gap: 12 }}>
      <AppText variant="label">We could not load {what}.</AppText>
      <AppText variant="caption" muted>Check your connection and try again.</AppText>
      <Button title="Try again" onPress={onRetry} />
    </Surface>
  );
}

export function Empty({ icon, title, message }: { icon: 'box' | 'doc' | 'ship' | 'chat' | 'bell'; title: string; message: string }) {
  return <StateView icon={icon} title={title} message={message} />;
}

export const row = { flexDirection: 'row', alignItems: 'center' } as const;
export const display = { fontFamily: theme.fonts.display } as const;
