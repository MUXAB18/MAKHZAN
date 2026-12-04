import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { AppText, FadeInUp, Icon, Surface, theme, timeAgo, useMarkNotificationsRead, useNotifications, PressableScale } from '@makhzan/mobile-core';
import { BackButton } from '../components/BackButton';
import { Page } from '../components/Page';
import { Empty, Failed, Loader } from '../lib/ui';

const ICON = { QUOTE: 'doc', ORDER: 'ship', MESSAGE: 'chat', SYSTEM: 'bell' } as const;

export default function NotificationsScreen() {
  const router = useRouter();
  const q = useNotifications();
  const readAll = useMarkNotificationsRead();
  const hasUnread = (q.data ?? []).some((n) => !n.read);
  useEffect(() => {
    if (!hasUnread) return;
    const t = setTimeout(() => readAll.mutate(), 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasUnread]);

  return (
    <Page bottomSpace={40}>
      <BackButton />
      <AppText variant="display" style={{ fontFamily: theme.fonts.display }}>Notifications</AppText>
      {q.isPending ? <Loader /> : q.isError ? <Failed what="notifications" onRetry={() => void q.refetch()} /> : (q.data ?? []).length === 0 ? (
        <Empty icon="bell" title="All quiet" message="Requests, orders and announcements will show up here." />
      ) : (
        (q.data ?? []).map((n, i) => (
          <FadeInUp key={n.id} index={i}>
            <PressableScale onPress={() => n.href && router.push(n.href as never)}>
              <Surface style={{ flexDirection: 'row', gap: 14, alignItems: 'center', padding: 14 }}>
                <View style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.primarySoft }}>
                  <Icon name={ICON[n.kind]} size={22} color={theme.colors.primary} filled />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="label" style={{ fontSize: 15 }}>{n.title}</AppText>
                  <AppText variant="caption" muted>{n.body}</AppText>
                  <AppText variant="caption" muted style={{ fontSize: 11, marginTop: 2 }}>{timeAgo(n.createdAt)}</AppText>
                </View>
                {!n.read ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: theme.colors.accent }} /> : null}
              </Surface>
            </PressableScale>
          </FadeInUp>
        ))
      )}
    </Page>
  );
}
