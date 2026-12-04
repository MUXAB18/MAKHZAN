import { notify } from '../state/alerts';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import {
  AppText,
  Chip,
  FloatingBar,
  Icon,
  ProductArt,
  Surface,
  theme,
  type IconName,
  Toggle as Switch,
} from '@makhzan/mobile-core';
import { DatePickerSheet } from '../components/DatePickerSheet';
import { BackButton } from '../components/BackButton';
import { Page } from '../components/Page';
import { money, productById } from '../data/sample';
import { useCurrency } from '../state/prefs';

const TERMS: { id: 'FOB' | 'CFR' | 'CIF'; hint: string; icon: IconName }[] = [
  { id: 'FOB', hint: 'You arrange shipping', icon: 'box' },
  { id: 'CFR', hint: 'Supplier ships to port', icon: 'ship' },
  { id: 'CIF', hint: 'Shipping and insurance', icon: 'shield' },
];
const PORTS = ['Jebel Ali', 'Dammam', 'Mombasa', 'Colombo'];
const WHEN = [
  { label: '2 weeks', days: 14 },
  { label: '1 month', days: 30 },
  { label: '2 months', days: 60 },
];

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000);
const fmtDate = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const dayKey = (d: Date) => d.toDateString();

function Title({ children }: { children: string }) {
  return <AppText accessibilityRole="header" style={{ fontFamily: theme.fonts.display, fontSize: 20, marginBottom: 10 }}>{children}</AppText>;
}

export default function RequestQuoteScreen() {
  useCurrency();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const p = productById(id);
  const router = useRouter();
  const [qty, setQty] = useState(100);
  const [terms, setTerms] = useState<(typeof TERMS)[number]['id']>('CIF');
  const [port, setPort] = useState('Jebel Ali');
  const [when, setWhen] = useState(() => inDays(30));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [sample, setSample] = useState(false);
  const [notes, setNotes] = useState('');
  const [sent, setSent] = useState(false);
  const on = (days: number) => dayKey(when) === dayKey(inDays(days));
  const [pop] = useState(() => new Animated.Value(0));

  const step = (d: number) => setQty((q) => Math.max(p.moq, q + d));

  useEffect(() => {
    if (!sent) return;
    Animated.spring(pop, { toValue: 1, speed: 10, bounciness: 14, useNativeDriver: true }).start();
    const t = setTimeout(() => router.replace('/quotes' as never), 1900);
    return () => clearTimeout(t);
  }, [sent, pop, router]);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Page bottomSpace={150}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BackButton />
          <View>
            <AppText variant="caption" muted style={{ fontWeight: '700', letterSpacing: 1.2 }}>STEP 1 OF 1</AppText>
            <AppText style={{ fontFamily: theme.fonts.display, fontSize: 28, lineHeight: 34 }}>Request a quote</AppText>
          </View>
        </View>

        <Surface style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10 }}>
          <ProductArt kind={p.kind} size={56} />
          <View style={{ flex: 1 }}>
            <AppText style={{ fontFamily: theme.fonts.display, fontSize: 17, lineHeight: 22 }} numberOfLines={1}>{p.name.split(',')[0]}</AppText>
            <AppText variant="caption" muted numberOfLines={1}>{p.supplier} · MOQ {p.moq} MT</AppText>
          </View>
        </Surface>

        <View>
          <Title>How much do you need?</Title>
          <Surface style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Pressable accessibilityRole="button" accessibilityLabel="Decrease quantity" onPress={() => step(-25)} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: theme.colors.background, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="minus" size={26} color={theme.colors.primary} />
              </Pressable>
              <View style={{ alignItems: 'center' }}>
                <AppText accessibilityLiveRegion="polite" style={{ fontFamily: theme.fonts.display, fontSize: 56, lineHeight: 62, color: theme.colors.primary }}>{qty}</AppText>
                <AppText variant="caption" muted>metric tons</AppText>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Increase quantity" onPress={() => step(25)} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="plus" size={26} color="#fff" />
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
              {[25, 50, 100, 250, 500].map((n) => (
                <Chip key={n} label={String(n)} tone="green" selected={qty === n} onPress={() => setQty(Math.max(p.moq, n))} />
              ))}
            </View>
          </Surface>
        </View>

        <View>
          <Title>Trade terms</Title>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 8 }}>
            {TERMS.map((t) => {
              const on = terms === t.id;
              return (
                <Pressable key={t.id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setTerms(t.id)} style={{ flex: 1, padding: 12, gap: 6, borderRadius: 22, backgroundColor: on ? theme.colors.primary : '#fff', ...(on ? theme.shadows.card : {}) }}>
                  <Icon name={t.icon} size={22} filled={on} color={on ? theme.colors.accent : theme.colors.primary} />
                  <AppText variant="label" style={{ color: on ? '#fff' : theme.colors.text }}>{t.id}</AppText>
                  <AppText variant="caption" style={{ fontSize: 11, lineHeight: 15, color: on ? theme.colors.onDark : theme.colors.textMuted }}>{t.hint}</AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View>
          <Title>Deliver to</Title>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {PORTS.map((x) => {
              const on = x === port;
              return (
                <Pressable key={x} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setPort(x)} style={{ height: 48, paddingHorizontal: 16, borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: on ? theme.colors.primarySoft : '#fff', borderWidth: 2, borderColor: on ? theme.colors.primary : 'transparent' }}>
                  <Icon name="pin" size={18} filled={on} color={theme.colors.primary} />
                  <AppText variant="label" style={{ color: theme.colors.primary }}>{x}</AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View>
          <Title>Needed by</Title>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {WHEN.map((w) => (
              <View key={w.days} style={{ flex: 1 }}>
                <Pressable accessibilityRole="radio" accessibilityState={{ checked: on(w.days) }} onPress={() => setWhen(inDays(w.days))} style={{ padding: 12, borderRadius: 20, alignItems: 'center', backgroundColor: on(w.days) ? theme.colors.primary : '#fff' }}>
                  <AppText variant="label" style={{ color: on(w.days) ? '#fff' : theme.colors.text }}>{w.label}</AppText>
                </Pressable>
              </View>
            ))}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Delivery by ${fmtDate(when)}. Choose another date`} onPress={() => setPickerOpen(true)} style={{ marginTop: 10, minHeight: 56, borderRadius: 20, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 }}>
            <Icon name="time" size={20} color={theme.colors.primary} />
            <AppText style={{ flex: 1, fontWeight: '600' }}>Delivery by {fmtDate(when)}</AppText>
            <AppText variant="label" style={{ color: theme.colors.primary }}>Change</AppText>
          </Pressable>
          <DatePickerSheet visible={pickerOpen} value={when} min={inDays(1)} title="Needed by" onConfirm={(d) => { setWhen(d); setPickerOpen(false); }} onClose={() => setPickerOpen(false)} />
        </View>

        <Surface style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}>
          <View style={{ flex: 1 }}>
            <AppText variant="label" style={{ fontSize: 15 }}>Send a sample first</AppText>
            <AppText variant="caption" muted>Check quality before a large order</AppText>
          </View>
          <Switch accessibilityLabel="Send a sample first" value={sample} onValueChange={setSample} />
        </Surface>

        <View>
          <Title>Notes for the supplier</Title>
          <TextInput
            accessibilityLabel="Notes for the supplier"
            value={notes}
            onChangeText={setNotes}
            multiline
            placeholder="Packaging, certificates, anything else…"
            placeholderTextColor={theme.colors.textMuted}
            style={{ minHeight: 96, padding: 16, borderRadius: 22, backgroundColor: '#fff', fontSize: 15, color: theme.colors.text, fontFamily: theme.fonts.sans, textAlignVertical: 'top' }}
          />
        </View>
      </Page>

      <FloatingBar>
        <View style={{ paddingLeft: 12 }}>
          <AppText variant="caption" muted>Estimated</AppText>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 20, lineHeight: 24, color: theme.colors.primary }}>{money(qty * p.priceFrom)}</AppText>
        </View>
        <Pressable accessibilityRole="button" onPress={() => {
          setSent(true);
          void notify('quotes', 'Quote request sent', `${p.name} · ${qty} MT. Suppliers will reply here.`, '/quotes');
        }} style={{ flex: 1, height: 56, borderRadius: 28, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 }}>
          <AppText style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>Send request</AppText>
          <Icon name="send" size={18} color="#fff" />
        </Pressable>
      </FloatingBar>

      {sent ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center', gap: 14 }]}>
          <Animated.View style={{ width: 104, height: 104, borderRadius: 52, backgroundColor: theme.colors.accent, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pop }] }}>
            <Icon name="check" size={56} color={theme.colors.primary} />
          </Animated.View>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 30, color: '#fff', opacity: 1 }}>Request sent</AppText>
          <AppText center style={{ color: theme.colors.onDark, maxWidth: 260 }}>{p.supplier} usually replies within a day.</AppText>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}
