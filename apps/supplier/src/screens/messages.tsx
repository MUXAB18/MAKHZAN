import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Avatar, FadeInUp, Icon, Surface, haptic, theme, timeAgo, useConversations, useMessages, useSendMessage, PressableScale } from '@makhzan/mobile-core';
import type { ConversationView } from '@makhzan/mobile-core';
import { BackButton } from '../components/BackButton';
import { Page } from '../components/Page';
import { Empty, Failed, Loader } from '../lib/ui';

function Thread({ conv, onBack }: { conv: ConversationView; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const msgs = useMessages(conv.id);
  const send = useSendMessage(conv.id);
  const [text, setText] = useState('');
  const submit = () => {
    const body = text.trim();
    if (!body) return;
    send.mutate(body, { onSuccess: () => haptic.success() });
    setText('');
  };
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <PressableScale accessibilityLabel="Back to messages" onPress={onBack} style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', ...theme.shadows.card }}>
          <Icon name="back" size={30} color={theme.colors.primary} />
        </PressableScale>
        <Avatar initials={conv.counterpart.name.slice(0, 2).toUpperCase()} gold size={42} />
        <View style={{ flex: 1 }}>
          <AppText variant="label" numberOfLines={1}>{conv.counterpart.name}</AppText>
          <AppText variant="caption" muted>{conv.counterpart.city ?? conv.counterpart.country}</AppText>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 10 }}>
        {msgs.isPending ? <Loader /> : (msgs.data ?? []).map((m, i) => (
          <FadeInUp key={m.id} index={i < 6 ? i : 0} style={{ alignSelf: m.mine ? 'flex-end' : 'flex-start', maxWidth: '82%' }}>
          <View style={{ padding: 12, paddingHorizontal: 16, borderRadius: 22, backgroundColor: m.mine ? theme.colors.primary : '#fff', ...theme.shadows.card }}>
            <AppText style={{ color: m.mine ? '#fff' : theme.colors.text }}>{m.body}</AppText>
            <AppText variant="caption" style={{ fontSize: 10, color: m.mine ? theme.colors.onDark : theme.colors.textMuted, marginTop: 2 }}>{timeAgo(m.createdAt)}</AppText>
          </View>
          </FadeInUp>
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 10, padding: 14, paddingBottom: Math.max(insets.bottom, 14), alignItems: 'center' }}>
        <TextInput value={text} onChangeText={setText} placeholder="Write a message" placeholderTextColor={theme.colors.textMuted} onSubmitEditing={submit} style={{ flex: 1, height: 52, borderRadius: 26, paddingHorizontal: 20, backgroundColor: '#fff', fontSize: 16, color: theme.colors.text }} />
        <PressableScale accessibilityLabel="Send" onPress={submit} style={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.accent }}>
          <Icon name="send" size={22} color="#3A2A05" filled />
        </PressableScale>
      </View>
    </KeyboardAvoidingView>
  );
}

export default function MessagesScreen() {
  const { c } = useLocalSearchParams<{ c?: string }>();
  const q = useConversations();
  const [open, setOpen] = useState<string | null>(null);
  const openId = open ?? c ?? null;
  const conv = (q.data ?? []).find((x) => x.id === openId);
  if (conv) return <Thread conv={conv} onBack={() => setOpen('')} />;
  return (
    <Page bottomSpace={40}>
      <BackButton />
      <AppText variant="display" style={{ fontFamily: theme.fonts.display }}>Messages</AppText>
      {q.isPending ? <Loader /> : q.isError ? <Failed what="messages" onRetry={() => void q.refetch()} /> : (q.data ?? []).length === 0 ? (
        <Empty icon="chat" title="No conversations" message="Message a buyer from any request or order." />
      ) : (
        (q.data ?? []).map((t, i) => (
          <FadeInUp key={t.id} index={i}>
            <Surface onPress={() => setOpen(t.id)} accessibilityLabel={`Chat with ${t.counterpart.name}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}>
              <Avatar initials={t.counterpart.name.slice(0, 2).toUpperCase()} gold />
              <View style={{ flex: 1 }}>
                <AppText variant="label" numberOfLines={1}>{t.counterpart.name}</AppText>
                <AppText variant="caption" muted numberOfLines={1}>{t.lastMessage?.body ?? 'No messages yet'}</AppText>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <AppText variant="caption" muted>{timeAgo(t.lastMessageAt)}</AppText>
                {t.unreadCount > 0 ? <View style={{ minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.accent }}><AppText style={{ fontSize: 11, fontWeight: '700', color: '#3A2A05' }}>{t.unreadCount}</AppText></View> : null}
              </View>
            </Surface>
          </FadeInUp>
        ))
      )}
    </Page>
  );
}
