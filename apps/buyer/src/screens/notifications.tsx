import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, FadeInUp, Icon, theme, timeAgo, useMarkNotificationsRead, useNotifications, type IconName, type NotificationView, StateView, SkeletonList } from '@makhzan/mobile-core';
import { BackButton } from '../components/BackButton';
import { Segments } from '../components/Segments';

type Kind = 'QUOTE' | 'ORDER' | 'MESSAGE' | 'SYSTEM';

const KIND: Record<Kind, { icon: IconName; bg: string; fg: string }> = {
  QUOTE: { icon: 'doc', bg: theme.colors.accentSoft, fg: theme.colors.accentInk },
  ORDER: { icon: 'ship', bg: theme.colors.primarySoft, fg: theme.colors.primary },
  MESSAGE: { icon: 'chat', bg: '#E3EEF8', fg: '#2B5C8A' },
  SYSTEM: { icon: 'shield', bg: theme.colors.successSoft, fg: theme.colors.success },
};

type Filter = 'all' | 'unread';

const isToday = (iso: string) => Date.now() - new Date(iso).getTime() < 86_400_000;

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const q = useNotifications();
  const markAllRead = useMarkNotificationsRead();
  const [filter, setFilter] = useState<Filter>('all');

  const notes = q.data ?? [];
  const unread = notes.filter((n) => !n.read).length;
  const shown = filter === 'unread' ? notes.filter((n) => !n.read) : notes;
  const markAll = () => markAllRead.mutate();
  const open = (n: NotificationView) => {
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

      {q.isPending ? (
        <SkeletonList />
      ) : q.isError ? (
        <StateView icon="bell" title="Can't load notifications" message="Check your connection and try again." action={{ label: 'Retry', onPress: () => void q.refetch() }} />
      ) : shown.length === 0 ? (
        <StateView icon="bell" title="You are all caught up" message="New quotes, shipments and messages will appear here." />
      ) : (
        (['Today', 'Earlier'] as const).map((group) => {
          const items = shown.filter((n) => (group === 'Today') === isToday(n.createdAt));
          if (items.length === 0) return null;
          return (
            <View key={group} style={{ gap: 10 }}>
              <AppText variant="caption" muted style={{ fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase' }}>
                {group}
              </AppText>
              {items.map((n, i) => {
                const k = KIND[n.kind as Kind] ?? KIND.SYSTEM;
                return (
                  <FadeInUp key={n.id} index={i + 1}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${n.read ? '' : 'Unread. '}${n.title}. ${n.body}. ${timeAgo(n.createdAt)}`}
                      onPress={() => open(n)}
                      style={({ pressed }) => ({
                        flexDirection: 'row',
                        gap: 14,
                        padding: 16,
                        borderRadius: 24,
                        backgroundColor: !n.read ? '#fff' : 'rgba(255,255,255,0.6)',
                        transform: [{ scale: pressed ? 0.98 : 1 }],
                        ...(!n.read ? theme.shadows.card : {}),
                      })}
                    >
                      <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: k.bg, alignItems: 'center', justifyContent: 'center' }}>
                        <Icon name={k.icon} size={22} color={k.fg} filled />
                      </View>
                      <View style={{ flex: 1, gap: 3 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <AppText variant="label" style={{ flex: 1 }} numberOfLines={1}>{n.title}</AppText>
                          <AppText variant="caption" muted>{timeAgo(n.createdAt)}</AppText>
                        </View>
                        <AppText variant="caption" muted numberOfLines={2}>{n.body}</AppText>
                      </View>
                      {!n.read ? (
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
