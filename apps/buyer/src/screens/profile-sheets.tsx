import { useEffect, useState } from 'react';
import { Alert, Animated, LayoutAnimation, Platform, Pressable, TextInput, UIManager, View } from 'react-native';
import { AppText, Button, Icon, TextField, haptic, theme, useSessionStore } from '@makhzan/mobile-core';
import { OptionList } from '../components/Sheet';
import { useT } from '../state/i18n';
import {
  CURRENCIES,
  LANGUAGES,
  PAYMENT_TERMS,
  PORTS,
  usePrefs,
  type Currency,
  type Language,
  type Member,
  type PaymentTerm,
} from '../state/prefs';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

/** Smooth height changes for expanding rows. */
export const smooth = () => LayoutAnimation.configureNext(LayoutAnimation.create(240, 'easeInEaseOut', 'opacity'));

const SOFT = '#EEEDE4';

function Note({ children }: { children: string }) {
  return (
    <AppText variant="caption" muted style={{ textAlign: 'center', paddingHorizontal: 8 }}>
      {children}
    </AppText>
  );
}

/* ------------------------------------------------------------------ company */

export function CompanySheet({ onDone }: { onDone: () => void }) {
  const company = usePrefs((s) => s.company);
  const set = usePrefs((s) => s.set);
  const email = useSessionStore((s) => s.user?.email);
  const [draft, setDraft] = useState(company);
  const patch = (k: keyof typeof draft) => (v: string) => setDraft((d) => ({ ...d, [k]: v }));

  const save = () => {
    set({ company: { name: draft.name.trim(), country: draft.country.trim(), phone: draft.phone.trim(), taxId: draft.taxId.trim() } });
    haptic.success();
    onDone();
  };

  return (
    <>
      <TextField label="Company name" icon="business" value={draft.name} onChangeText={patch('name')} placeholder="Gulf Fresh Trading LLC" autoCapitalize="words" returnKeyType="next" />
      <TextField label="Country" icon="globe" value={draft.country} onChangeText={patch('country')} placeholder="United Arab Emirates" autoCapitalize="words" returnKeyType="next" />
      <TextField label="Business phone" icon="phone" value={draft.phone} onChangeText={patch('phone')} placeholder="+971 4 000 0000" keyboardType="phone-pad" returnKeyType="next" />
      <TextField label="Tax / VAT number" icon="doc" value={draft.taxId} onChangeText={patch('taxId')} placeholder="Optional" autoCapitalize="characters" returnKeyType="done" onSubmitEditing={save} />
      <TextField label="Account email" icon="mail" value={email ?? ''} editable={false} hint="Your sign-in email. Change it from the sign-in settings." />
      <Button title="Save details" onPress={save} />
      <Note>Saved on this device.</Note>
    </>
  );
}

/* -------------------------------------------------------------------- ports */

export function PortsSheet({ onDone }: { onDone: () => void }) {
  const ports = usePrefs((s) => s.ports);
  const set = usePrefs((s) => s.set);
  const toggle = (p: string) => {
    haptic.select();
    set({ ports: ports.includes(p) ? ports.filter((x) => x !== p) : [...ports, p] });
  };
  return (
    <>
      <AppText variant="caption" muted>Suppliers quote CIF prices to the ports you pick. Choose all that apply.</AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {PORTS.map((p) => {
          const on = ports.includes(p);
          return (
            <Pressable
              key={p}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={p}
              onPress={() => toggle(p)}
              style={({ pressed }) => ({ height: 48, paddingHorizontal: 18, borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: on ? theme.colors.primary : '#fff', transform: [{ scale: pressed ? 0.95 : 1 }] })}
            >
              <Icon name={on ? 'check' : 'pin'} size={16} color={on ? '#fff' : theme.colors.textMuted} />
              <AppText variant="label" style={{ color: on ? '#fff' : theme.colors.text }}>{p}</AppText>
            </Pressable>
          );
        })}
      </View>
      <Button title={ports.length ? `Done · ${ports.length} selected` : 'Pick at least one port'} disabled={ports.length === 0} onPress={onDone} />
    </>
  );
}

/* --------------------------------------------------------------------- team */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function TeamSheet() {
  const team = usePrefs((s) => s.team);
  const set = usePrefs((s) => s.set);
  const email = useSessionStore((s) => s.user?.email);
  const [invite, setInvite] = useState('');
  const [error, setError] = useState<string>();

  const add = () => {
    const value = invite.trim().toLowerCase();
    if (!EMAIL.test(value)) return setError('Enter a valid email address.');
    if (team.some((m) => m.email.toLowerCase() === value)) return setError('That person is already on your team.');
    smooth();
    set({ team: [...team, { id: `m${Date.now()}`, email: value, role: 'Viewer', pending: true }] });
    haptic.success();
    setInvite('');
    setError(undefined);
  };

  const remove = (m: Member) =>
    Alert.alert(m.pending ? 'Cancel invite?' : 'Remove from team?', m.email, [
      { text: 'Keep', style: 'cancel' },
      {
        text: m.pending ? 'Cancel invite' : 'Remove',
        style: 'destructive',
        onPress: () => {
          smooth();
          set({ team: team.filter((x) => x.id !== m.id) });
        },
      },
    ]);

  return (
    <>
      <View style={{ gap: 8 }}>
        {team.map((m) => (
          <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 22, backgroundColor: '#fff' }}>
            <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: m.role === 'Owner' ? theme.colors.accent : theme.colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <AppText style={{ fontFamily: theme.fonts.display, fontSize: 15, color: m.role === 'Owner' ? theme.colors.accentInk : theme.colors.primary }}>
                {(m.role === 'Owner' ? email ?? 'You' : m.email).slice(0, 2).toUpperCase()}
              </AppText>
            </View>
            <View style={{ flex: 1 }}>
              <AppText variant="label" numberOfLines={1}>{m.role === 'Owner' ? email ?? 'You' : m.email}</AppText>
              <AppText variant="caption" muted>{m.pending ? 'Invite pending' : m.role}</AppText>
            </View>
            {m.role !== 'Owner' ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${m.email}`} onPress={() => remove(m)} hitSlop={8} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: theme.colors.dangerSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="close" size={18} color={theme.colors.danger} />
              </Pressable>
            ) : null}
          </View>
        ))}
      </View>
      <TextField label="Invite a teammate" icon="mail" value={invite} onChangeText={(v) => { setInvite(v); setError(undefined); }} placeholder="name@company.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} returnKeyType="send" onSubmitEditing={add} error={error} />
      <Button title="Send invite" onPress={add} disabled={!invite.trim()} />
    </>
  );
}

/* ------------------------------------------------------------------ payment */

export function PaymentSheet({ onDone }: { onDone: () => void }) {
  const payment = usePrefs((s) => s.payment);
  const set = usePrefs((s) => s.set);
  return (
    <>
      <AppText variant="caption" muted>Your preferred settlement method. It is pre-selected on new quotation requests.</AppText>
      <OptionList<PaymentTerm>
        options={(Object.keys(PAYMENT_TERMS) as PaymentTerm[]).map((id) => ({ id, label: PAYMENT_TERMS[id].label, hint: PAYMENT_TERMS[id].hint }))}
        value={payment}
        onSelect={(id) => {
          set({ payment: id });
          setTimeout(onDone, 260);
        }}
      />
      <Note>Makhzan never stores card or bank numbers in the app.</Note>
    </>
  );
}

/* ------------------------------------------------------------- language/FX */

export function LanguageSheet({ onDone }: { onDone: () => void }) {
  const t = useT();
  const language = usePrefs((s) => s.language);
  const set = usePrefs((s) => s.set);
  return (
    <>
      <OptionList<Language>
        options={(Object.keys(LANGUAGES) as Language[]).map((id) => ({ id, label: LANGUAGES[id] }))}
        value={language}
        onSelect={(id) => {
          set({ language: id });
          setTimeout(onDone, 260);
        }}
      />
      <Note>{t('pf.langNote')}</Note>
    </>
  );
}

export function CurrencySheet({ value, onSelect }: { value: Currency; onSelect: (c: Currency) => void }) {
  return (
    <>
      <OptionList<Currency>
        options={(Object.keys(CURRENCIES) as Currency[]).map((id) => ({ id, label: `${id} · ${CURRENCIES[id].label}`, value: id === 'USD' ? 'Base' : `1 USD = ${CURRENCIES[id].rate}` }))}
        value={value}
        onSelect={onSelect}
      />
      <Note>Every price in the app converts at these indicative rates. Contracts are settled in USD.</Note>
    </>
  );
}

/* --------------------------------------------------------------------- help */

const FAQ = [
  { q: 'How do I request a quotation?', a: 'Open any product, tap Request quote, choose quantity, terms and your delivery port, then send. The supplier replies inside the Quotes tab.' },
  { q: 'How long is a quotation valid?', a: 'Each offer shows a countdown. Once it expires the supplier must re-confirm the price, so answer before the timer ends.' },
  { q: 'What do Incoterms like FOB, CFR and CIF mean?', a: 'They set who pays for shipping and insurance. FOB: you pay from the port of loading. CFR: the supplier pays freight. CIF: the supplier pays freight and insurance.' },
  { q: 'How do I track an order?', a: 'Open Orders and tap a shipment. The route line shows how far it is between Karachi and your port, with the latest ETA.' },
  { q: 'Who is a verified supplier?', a: 'A supplier whose business registration, trade licence and work email were checked by the Makhzan team.' },
];

function FaqRow({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  const [rot] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(rot, { toValue: open ? 1 : 0, duration: 220, useNativeDriver: true }).start();
  }, [open, rot]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={() => {
        haptic.select();
        smooth();
        setOpen((o) => !o);
      }}
      style={{ padding: 16, borderRadius: 22, backgroundColor: '#fff', gap: 10 }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <AppText variant="label" style={{ flex: 1, fontSize: 15 }}>{q}</AppText>
        <Animated.View style={{ transform: [{ rotate: rot.interpolate({ inputRange: [0, 1], outputRange: ['90deg', '-90deg'] }) }] }}>
          <Icon name="next" size={18} color={theme.colors.textMuted} />
        </Animated.View>
      </View>
      {open ? <AppText variant="caption" muted style={{ lineHeight: 20 }}>{a}</AppText> : null}
    </Pressable>
  );
}

export function HelpSheet({ onContact }: { onContact: () => void }) {
  return (
    <>
      <View style={{ gap: 8 }}>{FAQ.map((f) => <FaqRow key={f.q} {...f} />)}</View>
      <Button title="Still stuck? Contact Makhzan" variant="secondary" onPress={onContact} />
    </>
  );
}

/* ------------------------------------------------------------------ contact */

const TOPICS = ['Order issue', 'Quotation', 'Payment', 'Account', 'Other'] as const;

export function ContactSheet({ onDone }: { onDone: () => void }) {
  const tickets = usePrefs((s) => s.tickets);
  const set = usePrefs((s) => s.set);
  const [topic, setTopic] = useState<(typeof TOPICS)[number]>('Order issue');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [pop] = useState(() => new Animated.Value(0));
  const ok = message.trim().length >= 10;

  const send = () => {
    if (!ok) return;
    set({ tickets: [{ id: `t${Date.now()}`, topic, message: message.trim(), at: Date.now() }, ...tickets] });
    haptic.success();
    smooth();
    setSent(true);
    Animated.spring(pop, { toValue: 1, speed: 12, bounciness: 14, useNativeDriver: true }).start();
  };

  if (sent) {
    return (
      <View style={{ alignItems: 'center', gap: 14, paddingVertical: 18 }}>
        <Animated.View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pop }], opacity: pop }}>
          <Icon name="check" size={42} color="#fff" />
        </Animated.View>
        <AppText style={{ fontFamily: theme.fonts.display, fontSize: 24, lineHeight: 30 }}>Message logged</AppText>
        <AppText muted center>We've kept your note about "{topic}". Support replies will appear in your Messages as soon as the support inbox goes live.</AppText>
        <Button title="Done" onPress={onDone} />
      </View>
    );
  }

  return (
    <>
      <AppText variant="label" muted>What is this about?</AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {TOPICS.map((t) => {
          const on = t === topic;
          return (
            <Pressable key={t} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { haptic.select(); setTopic(t); }} style={({ pressed }) => ({ height: 40, paddingHorizontal: 16, borderRadius: 20, justifyContent: 'center', backgroundColor: on ? theme.colors.primary : '#fff', transform: [{ scale: pressed ? 0.95 : 1 }] })}>
              <AppText variant="label" style={{ color: on ? '#fff' : theme.colors.text, fontSize: 14 }}>{t}</AppText>
            </Pressable>
          );
        })}
      </View>
      <View style={{ borderRadius: 22, backgroundColor: '#fff', padding: 14, minHeight: 130, borderWidth: 1.5, borderColor: message ? theme.colors.primary : 'transparent' }}>
        <TextInput
          accessibilityLabel="Your message"
          value={message}
          onChangeText={setMessage}
          multiline
          placeholder="Tell us what happened (at least 10 characters)"
          placeholderTextColor={theme.colors.textMuted}
          style={{ minHeight: 100, textAlignVertical: 'top', fontSize: 16, color: theme.colors.text, fontFamily: theme.fonts.sans }}
        />
      </View>
      <Button title="Send message" onPress={send} disabled={!ok} />
      {tickets.length > 0 ? <AppText variant="caption" muted center>{tickets.length} earlier {tickets.length === 1 ? 'message' : 'messages'} kept on this device</AppText> : null}
    </>
  );
}

/* -------------------------------------------------------------------- terms */

const TERMS: [string, string][] = [
  ['Who can trade', 'Makhzan connects verified wholesale buyers with verified Pakistani suppliers and exporters. Accounts must belong to a registered business.'],
  ['Quotations and orders', 'A quotation you accept becomes a binding order on the terms shown, including quantity, price, Incoterm and validity.'],
  ['Your data', 'Your sign-in session is kept in your phone\'s secure storage. Quotations, orders and messages are visible only to you and the supplier involved.'],
  ['Notifications', 'You can switch quote, order and message alerts on or off at any time in Settings.'],
  ['Your choices', 'Preferences such as currency and ports are stored on this device. Signing out ends your session.'],
];

export function TermsSheet() {
  return (
    <>
      {TERMS.map(([h, b]) => (
        <View key={h} style={{ padding: 16, borderRadius: 22, backgroundColor: '#fff', gap: 6 }}>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 17, lineHeight: 22 }}>{h}</AppText>
          <AppText variant="caption" muted style={{ lineHeight: 20 }}>{b}</AppText>
        </View>
      ))}
      <View style={{ height: 1, backgroundColor: SOFT }} />
      <Note>Plain-language summary. The full legal terms are published before public launch.</Note>
    </>
  );
}
