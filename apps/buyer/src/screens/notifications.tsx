import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, FadeInUp, Icon, theme, type IconName, StateView } from '@makhzan/mobile-core';
import { BackButton } from '../components/BackButton';
import { Segments } from '../components/Segments';

type Kind = 'quote' | 'order' | 'message' | 'system';

interface Note {
  id: string;
  kind: Kind;
  title: string;
  body: string;
  time: string;
  group: 'Today' | 'Earlier';
  unread: boolean;
  href?: string;
}

const KIND: Record<Kind, { icon: IconName; bg: string; fg: string }> = {
  quote: { icon: 'doc', bg: theme.colors.accentSoft, fg: theme.colors.accentInk },
  order: { icon: 'ship', bg: theme.colors.primarySoft, fg: theme.colors.primary },
  message: { icon: 'chat', bg: '#E3EEF8', fg: '#2B5C8A' },
  system: { icon: 'shield', bg: theme.colors.successSoft, fg: theme.colors.success },
};

const START: Note[] = [
  { id: 'n1', kind: 'quote', title: 'Quotation ready', body: 'Al-Noor Rice Mills sent a quote for 100 MT Super Kernel Basmati.', time: '2h ago', group: 'Today', unread: true, href: '/quote/q1' },
  { id: 'n2', kind: 'message', title: 'New message', body: 'Do you need 25 kg bags or jumbo bags?', time: '3h ago', group: 'Today', unread: true, href: '/messages' },
  { id: 'n3', kind: 'order', title: 'Shipment departed', body: 'Order MK-2041 left Karachi port and is now in transit.', time: '5h ago', group: 'Today', unread: true, href: '/order/MK-2041' },
  { id: 'n4', kind: 'quote', title: 'Quote expires soon', body: 'Your quotation for Basmati rice expires in 2 days.', time: 'Yesterday', group: 'Earlier', unread: false, href: '/quote/q1' },
  { id: 'n5', kind: 'order', title: 'Order confirmed', body: 'Order MK-2038 is confirmed and being prepared.', time: 'Yesterday', group: 'Earlier', unread: false, href: '/order/MK-2038' },
  { id: 'n6', kind: 'system', title: 'Supplier verified', body: 'Kunri Spice House completed Makhzan verification.', time: '3 days ago', group: 'Earlier', unread: false },
  { id: 'n7', kind: 'order', title: 'Order delivered', body: 'Order MK-2031 was delivered. Rate your supplier.', time: '1 week ago', group: 'Earlier', unread: false, href: '/order/MK-2031' },
];

type Filter = 'all' | 'unread';

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [notes, setNotes] = useState(START);
  const [filter, setFilter] = useState<Filter>('all');

  const unread = notes.filter((n) => n.unread).length;
  const shown = filter === 'unread' ? notes.filter((n) => n.unread) : notes;
  const markAll = () => setNotes((all) => all.map((n) => ({ ...n, unread: false })));
  const open = (n: Note) => {
    setNotes((all) => all.map((x) => (x.id === n.id ? { ...x, unread: false } : x)));
    if (n.href) router.push(n.href as never);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 40, paddingHorizontal: 20, gap: 16 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <BackButton />
        <AppText accessibilityRole="header" style={{ flex: 1, fontFamily: theme.fonts.display, fontSize: 30, lineHeight: 36 }}>
          Notifications
        </AppText>
        {unread > 0 ? (
          <Pressable accessibilityRole="button" onPress={markAll} hitSlop={8}>
            <AppText variant="label" style={{ color: theme.colors.primary }}>Mark all read</AppText>
          </Pressable>
        ) : null}
      </View>

      <Segments
        value={filter}
        onChange={setFilter}
        tabs={[
          { id: 'all', label: 'All' },
          { id: 'unread', label: 'Unread', count: unread },
        ]}
      />

      {shown.length === 0 ? (
        <StateView icon="bell" title="You are all caught up" message="New quotes, shipments and messages will appear here." />
      ) : (
        (['Today', 'Earlier'] as const).map((group) => {
          const items = shown.filter((n) => n.group === group);
          if (items.length === 0) return null;
          return (
            <View key={group} style={{ gap: 10 }}>
              <AppText variant="caption" muted style={{ fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase' }}>
                {group}
              </AppText>
              {items.map((n, i) => {
                const k = KIND[n.kind];
                return (
                  <FadeInUp key={n.id} index={i + 1}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${n.unread ? 'Unread. ' : ''}${n.title}. ${n.body}. ${n.time}`}
                      onPress={() => open(n)}
                      style={({ pressed }) => ({
                        flexDirection: 'row',
                        gap: 14,
                        padding: 16,
                        borderRadius: 24,
                        backgroundColor: n.unread ? '#fff' : 'rgba(255,255,255,0.6)',
                        transform: [{ scale: pressed ? 0.98 : 1 }],
                        ...(n.unread ? theme.shadows.card : {}),
                      })}
                    >
                      <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: k.bg, alignItems: 'center', justifyContent: 'center' }}>
                        <Icon name={k.icon} size={22} color={k.fg} filled />
                      </View>
                      <View style={{ flex: 1, gap: 3 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <AppText variant="label" style={{ flex: 1 }} numberOfLines={1}>{n.title}</AppText>
                          <AppText variant="caption" muted>{n.time}</AppText>
                        </View>
                        <AppText variant="caption" muted numberOfLines={2}>{n.body}</AppText>
                      </View>
                      {n.unread ? (
                        <View style={{ position: 'absolute', top: 14, right: 14, width: 9, height: 9, borderRadius: 5, backgroundColor: theme.colors.accent }} />
                      ) : null}
                    </Pressable>
                  </FadeInUp>
                );
              })}
            </View>
          );
        })
      )}
    </ScrollView>
  );
}
