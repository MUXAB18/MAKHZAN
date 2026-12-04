import { useLocalSearchParams, useRouter } from 'expo-router';
import { Animated, Pressable, View } from 'react-native';
import {
  AppText,
  Avatar,
  Chip,
  FloatingBar,
  Icon,
  ProductArt,
  Surface,
  theme,
  useGrow,
} from '@makhzan/mobile-core';
import { BackButton } from '../components/BackButton';
import { Page } from '../components/Page';
import { ORDERS, money } from '../data/sample';
import { RouteLine } from './orders';
import { useCurrency } from '../state/prefs';

const STEPS = [
  { title: 'Order confirmed', time: '2 Dec · 30% advance received' },
  { title: 'Packed and inspected', time: '18 Dec · Quality report attached' },
  { title: 'At sea', time: 'Departed Karachi 24 Dec' },
  { title: 'Delivered at Jebel Ali', time: 'Expected 14 Jan' },
] as const;

const DOCS = [
  { name: 'Commercial invoice', meta: 'PDF · 212 KB' },
  { name: 'Packing list', meta: 'PDF · 96 KB' },
  { name: 'Bill of lading', meta: 'PDF · 340 KB' },
  { name: 'Quality report', meta: 'PDF · 1.2 MB' },
];

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <View style={{ flex: 1, padding: 12, borderRadius: 18, backgroundColor: theme.colors.background }}>
      <AppText variant="caption" muted style={{ fontSize: 11 }}>{k}</AppText>
      <AppText variant="label" numberOfLines={1}>{v}</AppText>
    </View>
  );
}

function PaidBar({ share }: { share: number }) {
  const grow = useGrow(share);
  return (
    <View style={{ height: 10, borderRadius: 5, backgroundColor: '#EEEDE4', overflow: 'hidden' }}>
      <Animated.View style={{ height: 10, borderRadius: 5, backgroundColor: theme.colors.primary, width: grow.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
    </View>
  );
}

export default function OrderDetailScreen() {
  useCurrency();
  const { id } = useLocalSearchParams<{ id: string }>();
  const o = ORDERS.find((x) => x.id === id) ?? ORDERS[0]!;
  const router = useRouter();
  const go = (path: string) => router.push(path as never);
  const delivered = o.status === 'Delivered';
  const paid = delivered ? 1 : 0.3;

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Page bottomSpace={150}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BackButton />
          <View style={{ flex: 1 }}>
            <AppText variant="caption" muted style={{ fontWeight: '700', letterSpacing: 1.2 }}>ORDER {o.id}</AppText>
            <AppText style={{ fontFamily: theme.fonts.display, fontSize: 28, lineHeight: 34 }}>{o.status}</AppText>
          </View>
          <Chip label={delivered ? 'Completed' : 'On schedule'} tone={delivered ? 'green' : 'gold'} />
        </View>

        <Surface dark style={{ padding: 20, gap: 16, overflow: 'hidden', borderRadius: 30 }}>
          <View style={{ position: 'absolute', right: -50, top: -60, width: 220, height: 220, borderRadius: 110, backgroundColor: theme.colors.primaryRaised }} />
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
            <View>
              <AppText variant="caption" style={{ color: '#A9C9B8', fontWeight: '700', letterSpacing: 1.2 }}>{delivered ? 'DELIVERED' : 'ESTIMATED ARRIVAL'}</AppText>
              <AppText style={{ fontFamily: theme.fonts.display, fontSize: 38, lineHeight: 44, color: '#fff' }}>{o.eta}</AppText>
            </View>
            {!delivered ? (
              <View style={{ alignItems: 'flex-end' }}>
                <AppText style={{ fontFamily: theme.fonts.display, fontSize: 28, lineHeight: 34, color: theme.colors.accent }}>11</AppText>
                <AppText variant="caption" style={{ color: theme.colors.onDark }}>days to go</AppText>
              </View>
            ) : null}
          </View>
          <RouteLine progress={o.progress} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[['Vessel', 'MV Indus Star'], ['Container', 'MSKU 482 910'], ['Terms', 'CIF']].map(([k, v]) => (
              <View key={k} style={{ flex: 1, padding: 10, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.1)' }}>
                <AppText variant="caption" style={{ color: theme.colors.onDark, fontSize: 11 }}>{k}</AppText>
                <AppText variant="label" numberOfLines={1} style={{ color: '#fff', fontSize: 13 }}>{v}</AppText>
              </View>
            ))}
          </View>
        </Surface>

        <Surface style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
          <ProductArt kind={o.product.kind} size={56} />
          <View style={{ flex: 1 }}>
            <AppText style={{ fontFamily: theme.fonts.display, fontSize: 18, lineHeight: 24 }} numberOfLines={1}>{o.product.name.split(',')[0]}</AppText>
            <AppText variant="caption" muted>{o.qty} MT · {o.product.packaging}</AppText>
          </View>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 20, color: theme.colors.primary }}>{money(o.total)}</AppText>
        </Surface>

        <View>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 22, marginBottom: 10 }} accessibilityRole="header">Journey</AppText>
          <Surface>
            {STEPS.map((s, i) => {
              const complete = delivered ? true : i < o.stage;
              const current = !delivered && i === o.stage;
              return (
                <View key={s.title} style={{ flexDirection: 'row', gap: 14 }}>
                  <View style={{ alignItems: 'center' }}>
                    <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: complete ? theme.colors.primary : current ? theme.colors.accent : '#E9E7DC' }}>
                      {complete ? <Icon name="check" size={15} color="#fff" /> : null}
                      {current ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: '#fff' }} /> : null}
                    </View>
                    {i < STEPS.length - 1 ? <View style={{ width: 3, height: 34, borderRadius: 2, backgroundColor: complete ? theme.colors.primary : '#E9E7DC' }} /> : null}
                  </View>
                  <View style={{ paddingBottom: 14, flex: 1 }}>
                    <AppText variant="label" style={{ fontSize: 15, color: complete || current ? theme.colors.text : theme.colors.textMuted }}>{s.title}</AppText>
                    <AppText variant="caption" muted>{s.time}</AppText>
                  </View>
                </View>
              );
            })}
          </Surface>
        </View>

        <View>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 22, marginBottom: 10 }} accessibilityRole="header">Payment</AppText>
          <Surface style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <AppText style={{ fontFamily: theme.fonts.display, fontSize: 28, lineHeight: 34, color: theme.colors.primary }}>{money(Math.round(o.total * paid))}</AppText>
              <AppText variant="caption" muted>of {money(o.total)} paid</AppText>
            </View>
            <PaidBar share={paid} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Fact k="Advance (30%)" v="Paid 2 Dec" />
              <Fact k="Balance (70%)" v={delivered ? 'Paid' : 'Due on B/L'} />
            </View>
          </Surface>
        </View>

        <View>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 22, marginBottom: 10 }} accessibilityRole="header">Documents</AppText>
          <Surface style={{ paddingVertical: 4 }}>
            {DOCS.map((d, i) => (
              <Pressable key={d.name} accessibilityRole="button" accessibilityLabel={`Download ${d.name}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, borderBottomWidth: i < DOCS.length - 1 ? 1 : 0, borderBottomColor: '#EEEDE4' }}>
                <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: theme.colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="doc" size={20} color={theme.colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="label" style={{ fontSize: 15 }}>{d.name}</AppText>
                  <AppText variant="caption" muted>{d.meta}</AppText>
                </View>
                <Icon name="download" size={22} color={theme.colors.primary} />
              </Pressable>
            ))}
          </Surface>
        </View>

        <Surface style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
          <Avatar initials={o.product.initials} />
          <View style={{ flex: 1 }}>
            <AppText variant="label">{o.product.supplier}</AppText>
            <AppText variant="caption" style={{ color: theme.colors.primary, fontWeight: '600' }}>Verified supplier · {o.product.city}</AppText>
          </View>
        </Surface>
      </Page>

      <FloatingBar>
        <Pressable accessibilityRole="button" onPress={() => go('/messages')} style={{ flex: 1, height: 56, borderRadius: 28, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 }}>
          <Icon name="chat" size={22} color="#fff" />
          <AppText style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>Message supplier</AppText>
        </Pressable>
      </FloatingBar>
    </View>
  );
}
