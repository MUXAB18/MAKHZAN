import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Avatar, FadeInUp, Icon, ProductArt, theme } from '@makhzan/mobile-core';
import { BackButton } from '../components/BackButton';
import { PRODUCTS } from '../data/sample';

interface Msg {
  id: number;
  mine: boolean;
  text: string;
  time: string;
}

const START: Msg[] = [
  { id: 1, mine: false, text: 'Hello! We received your request for 100 MT. We can offer CIF Jebel Ali.', time: '09:12' },
  { id: 2, mine: false, text: 'Do you need 25 kg bags or jumbo bags?', time: '09:12' },
  { id: 3, mine: true, text: '25 kg bags please. Can you ship before 20 January?', time: '09:20' },
  { id: 4, mine: false, text: 'Yes, we can be ready by 18 January. Sending the formal quotation now.', time: '09:26' },
];
const QUICK = ['Send samples?', 'Payment terms', 'Certificates', 'Better price?'];
const REPLIES = [
  'Thanks for asking! Let me check with our team and get back to you shortly.',
  'Of course. I will share the details in the quotation.',
  'Noted. We will confirm this today.',
];

const now = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

function Dot({ delay }: { delay: number }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1, duration: 320, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 320, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.delay(400 - delay),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, delay]);
  return <Animated.View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: theme.colors.textMuted, opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }] }} />;
}

function Typing() {
  return (
    <View style={{ alignSelf: 'flex-start', flexDirection: 'row', gap: 5, paddingVertical: 16, paddingHorizontal: 16, borderRadius: 22, borderBottomLeftRadius: 6, backgroundColor: '#fff' }}>
      <Dot delay={0} />
      <Dot delay={130} />
      <Dot delay={260} />
    </View>
  );
}

export default function MessagesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const product = PRODUCTS[0]!;
  const scroller = useRef<{ scrollToEnd: (o?: { animated?: boolean }) => void } | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [messages, setMessages] = useState(START);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  const send = (raw: string) => {
    const t = raw.trim();
    if (!t) return;
    setMessages((m) => [...m, { id: m.length + 1, mine: true, text: t, time: now() }]);
    setText('');
    timers.current.push(
      setTimeout(() => setTyping(true), 700),
      setTimeout(() => {
        setTyping(false);
        setMessages((m) => [...m, { id: m.length + 1, mine: false, text: REPLIES[m.length % REPLIES.length]!, time: now() }]);
      }, 2600),
    );
  };

  const canSend = text.trim().length > 0;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.colors.background }}>
        <BackButton />
        <View>
          <Avatar initials={product.initials} size={46} />
          <View style={{ position: 'absolute', right: -1, bottom: -1, width: 14, height: 14, borderRadius: 7, backgroundColor: '#3CCB7F', borderWidth: 2.5, borderColor: theme.colors.background }} />
        </View>
        <View style={{ flex: 1 }}>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 18, lineHeight: 24 }} numberOfLines={1}>{product.supplier}</AppText>
          <AppText variant="caption" style={{ color: theme.colors.leaf, fontWeight: '600' }}>{typing ? 'typing…' : 'Online · replies in about 1 hour'}</AppText>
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
        <Pressable accessibilityRole="button" accessibilityLabel={`About ${product.name}`} onPress={() => router.push(`/product/${product.id}` as never)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 22, backgroundColor: '#fff', ...theme.shadows.card }}>
          <ProductArt kind={product.kind} size={46} />
          <View style={{ flex: 1 }}>
            <AppText variant="label" numberOfLines={1}>{product.name.split(',')[0]}</AppText>
            <AppText variant="caption" muted>Quotation request · 100 MT · CIF</AppText>
          </View>
          <Icon name="next" size={20} color={theme.colors.textMuted} />
        </Pressable>

        <View style={{ alignSelf: 'center', paddingVertical: 4, paddingHorizontal: 12, borderRadius: 12, backgroundColor: '#E9E7DC', marginVertical: 4 }}>
          <AppText variant="caption" muted style={{ fontWeight: '600' }}>Today</AppText>
        </View>

        {messages.map((m, i) => (
          <FadeInUp key={m.id} index={i < START.length ? i : 0}>
            <View style={{ alignSelf: m.mine ? 'flex-end' : 'flex-start', maxWidth: '82%', paddingVertical: 10, paddingHorizontal: 15, borderRadius: 22, borderBottomRightRadius: m.mine ? 6 : 22, borderBottomLeftRadius: m.mine ? 22 : 6, backgroundColor: m.mine ? theme.colors.primary : '#fff' }}>
              <AppText style={{ color: m.mine ? '#fff' : theme.colors.text, fontSize: 15, lineHeight: 22 }}>{m.text}</AppText>
              <View style={{ flexDirection: 'row', alignSelf: 'flex-end', alignItems: 'center', gap: 4, marginTop: 2 }}>
                <AppText style={{ fontSize: 10.5, lineHeight: 14, color: m.mine ? theme.colors.onDark : theme.colors.textMuted }}>{m.time}</AppText>
                {m.mine ? <Icon name="check" size={12} color={theme.colors.accent} /> : null}
              </View>
            </View>
          </FadeInUp>
        ))}

        <FadeInUp index={5}>
          <Pressable accessibilityRole="button" accessibilityLabel="Review quotation" onPress={() => router.push('/quote/q1' as never)} style={{ alignSelf: 'flex-start', width: 250, padding: 14, gap: 8, borderRadius: 24, backgroundColor: theme.colors.accentSoft, borderWidth: 1.5, borderColor: '#F0DCA6' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name="doc" size={18} filled color={theme.colors.accentInk} />
              <AppText variant="caption" style={{ color: theme.colors.accentInk, fontWeight: '700', letterSpacing: 1 }}>QUOTATION</AppText>
            </View>
            <AppText style={{ fontFamily: theme.fonts.display, fontSize: 28, lineHeight: 34, color: theme.colors.accentInk }}>$118,500</AppText>
            <AppText variant="caption" style={{ color: theme.colors.accentInk }}>100 MT · CIF Jebel Ali · 2 days left</AppText>
            <View style={{ height: 40, borderRadius: 20, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' }}>
              <AppText variant="label" style={{ color: '#fff' }}>Review offer</AppText>
            </View>
          </Pressable>
        </FadeInUp>

        {typing ? <Typing /> : null}
      </ScrollView>

      <View style={{ paddingBottom: Math.max(insets.bottom, 12) + 4 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 10 }}>
          {QUICK.map((q) => (
            <Pressable key={q} accessibilityRole="button" onPress={() => send(q)} style={{ height: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', ...theme.shadows.card }}>
              <AppText variant="label" style={{ fontSize: 13 }}>{q}</AppText>
            </Pressable>
          ))}
        </ScrollView>
        <View style={{ marginHorizontal: 16, height: 64, borderRadius: 32, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', paddingLeft: 8, paddingRight: 8, gap: 8, ...theme.shadows.float }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Attach file" style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: theme.colors.background, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="attach" size={22} color={theme.colors.primary} />
          </Pressable>
          <TextInput
            accessibilityLabel="Message"
            value={text}
            onChangeText={setText}
            onSubmitEditing={() => send(text)}
            returnKeyType="send"
            placeholder="Write a message"
            placeholderTextColor={theme.colors.textMuted}
            style={{ flex: 1, fontSize: 16, color: theme.colors.text, fontFamily: theme.fonts.sans }}
          />
          <Pressable accessibilityRole="button" accessibilityLabel="Send" accessibilityState={{ disabled: !canSend }} disabled={!canSend} onPress={() => send(text)} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: canSend ? theme.colors.primary : '#CFD4C8', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="send" size={20} color="#fff" />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
