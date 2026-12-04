import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Avatar, FadeInUp, Icon, StateView, Surface, theme, timeAgo, useConversations, useMessages, useSendMessage, type ConversationView, PressableScale, SkeletonList } from '@makhzan/mobile-core';
import { Page } from '../components/Page';

const QUICK = ['Is this still available?', 'Payment terms', 'Certificates', 'Better price?'];

function Thread({ conv, onBack }: { conv: ConversationView; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const msgs = useMessages(conv.id);
  const send = useSendMessage(conv.id);
  const scroller = useRef<{ scrollToEnd: (o?: { animated?: boolean }) => void } | null>(null);
  const [text, setText] = useState('');
  const submit = (raw: string) => {
    const t = raw.trim();
    if (!t || send.isPending) return;
    send.mutate(t);
    setText('');
  };
  const canSend = text.trim().length > 0 && !send.isPending;
  const initials = conv.counterpart.name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('');

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.colors.background }}>
        <PressableScale accessibilityRole="button" accessibilityLabel="Back to messages" onPress={onBack} style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', ...theme.shadows.card }}>
          <Icon name="back" size={30} color={theme.colors.primary} />
        </PressableScale>
        <Avatar initials={initials} size={46} />
        <View style={{ flex: 1 }}>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 18, lineHeight: 24 }} numberOfLines={1}>{conv.counterpart.name}</AppText>
          <AppText variant="caption" muted>{conv.counterpart.city ?? conv.counterpart.country}</AppText>
        </View>
      </View>

      <ScrollView
        ref={(r) => {
          scroller.current = r as unknown as typeof scroller.current;
        }}
        onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: true })}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12, gap: 8 }}
      >
        {msgs.isPending ? (
          <SkeletonList />
        ) : (msgs.data ?? []).length === 0 ? (
          <StateView icon="chat" title="Say hello" message={`Start the conversation with ${conv.counterpart.name}.`} />
        ) : (
          (msgs.data ?? []).map((m, i) => (
            <FadeInUp key={m.id} index={i < 6 ? i : 0}>
              <View style={{ alignSelf: m.mine ? 'flex-end' : 'flex-start', maxWidth: '82%', paddingVertical: 10, paddingHorizontal: 15, borderRadius: 22, borderBottomRightRadius: m.mine ? 6 : 22, borderBottomLeftRadius: m.mine ? 22 : 6, backgroundColor: m.mine ? theme.colors.primary : '#fff' }}>
                <AppText style={{ color: m.mine ? '#fff' : theme.colors.text, fontSize: 15, lineHeight: 22 }}>{m.body}</AppText>
                <View style={{ flexDirection: 'row', alignSelf: 'flex-end', alignItems: 'center', gap: 4, marginTop: 2 }}>
                  <AppText style={{ fontSize: 10.5, lineHeight: 14, color: m.mine ? theme.colors.onDark : theme.colors.textMuted }}>{timeAgo(m.createdAt)}</AppText>
                  {m.mine && m.readAt ? <Icon name="check" size={12} color={theme.colors.accent} /> : null}
                </View>
              </View>
            </FadeInUp>
          ))
        )}
      </ScrollView>

      <View style={{ paddingBottom: Math.max(insets.bottom, 12) + 4 }}>
        {send.isError ? (
          <AppText accessibilityRole="alert" style={{ color: theme.colors.danger, paddingHorizontal: 20, paddingBottom: 8 }}>Message not sent. Try again.</AppText>
        ) : null}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 10 }}>
          {QUICK.map((q) => (
            <PressableScale key={q} accessibilityRole="button" onPress={() => submit(q)} style={{ height: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', ...theme.shadows.card }}>
              <AppText variant="label" style={{ fontSize: 13 }}>{q}</AppText>
            </PressableScale>
          ))}
        </ScrollView>
        <View style={{ marginHorizontal: 16, height: 64, borderRadius: 32, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8, gap: 8, ...theme.shadows.float }}>
          <TextInput
            accessibilityLabel="Message"
            value={text}
            onChangeText={setText}
            onSubmitEditing={() => submit(text)}
            returnKeyType="send"
            placeholder="Write a message"
            placeholderTextColor={theme.colors.textMuted}
            style={{ flex: 1, fontSize: 16, color: theme.colors.text, fontFamily: theme.fonts.sans }}
          />
          <PressableScale accessibilityRole="button" accessibilityLabel="Send" accessibilityState={{ disabled: !canSend }} disabled={!canSend} onPress={() => submit(text)} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: canSend ? theme.colors.primary : '#CFD4C8', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="send" size={20} color="#fff" />
          </PressableScale>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

export default function MessagesScreen() {
  const { c } = useLocalSearchParams<{ c?: string }>();
  const q = useConversations();
  const [open, setOpen] = useState<string | null>(null);
  const openId = open === '' ? null : (open ?? c ?? null);
  const conv = (q.data ?? []).find((x) => x.id === openId);
  if (conv) return <Thread conv={conv} onBack={() => setOpen('')} />;
  return (
    <Page title="Messages" subtitle="Talk to suppliers about quotes and orders.">
      {q.isPending ? (
        <SkeletonList />
      ) : q.isError ? (
        <StateView icon="chat" title="Can't load messages" message="Check your connection and try again." action={{ label: 'Retry', onPress: () => void q.refetch() }} />
      ) : (q.data ?? []).length === 0 ? (
        <StateView icon="chat" title="No conversations yet" message="Open a product and tap the chat button to message a supplier." />
      ) : (
        (q.data ?? []).map((t, i) => (
          <FadeInUp key={t.id} index={i}>
            <Surface onPress={() => setOpen(t.id)} accessibilityLabel={`Chat with ${t.counterpart.name}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}>
              <Avatar initials={t.counterpart.name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('')} />
              <View style={{ flex: 1 }}>
                <AppText variant="label" numberOfLines={1}>{t.counterpart.name}</AppText>
                <AppText variant="caption" muted numberOfLines={1}>{t.lastMessage?.body ?? 'No messages yet'}</AppText>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <AppText variant="caption" muted>{timeAgo(t.lastMessageAt)}</AppText>
                {t.unreadCount > 0 ? (
                  <View style={{ minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.accent }}>
                    <AppText style={{ fontSize: 11, fontWeight: '700', color: '#3A2A05' }}>{t.unreadCount}</AppText>
                  </View>
                ) : null}
              </View>
            </Surface>
          </FadeInUp>
        ))
      )}
    </Page>
  );
}
