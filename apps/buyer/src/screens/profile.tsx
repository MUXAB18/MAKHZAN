import { useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'expo-router';
import { ensureAlertPermission, notify, SAMPLE, type AlertKind } from '../state/alerts';
import { Alert, Animated, Pressable, View } from 'react-native';
import {
  AppText,
  Avatar,
  Chip,
  Icon,
  Surface,
  haptic,
  theme,
  useGrow,
  useSessionStore,
  type IconName,
  Toggle as Switch,
  setOnboarded,
} from '@makhzan/mobile-core';
import { Page } from '../components/Page';
import { Sheet } from '../components/Sheet';
import { useT, type Key, type TFn } from '../state/i18n';
import { CURRENCIES, LANGUAGES, PAYMENT_TERMS, usePrefs, type Currency } from '../state/prefs';
import {
  CompanySheet,
  ContactSheet,
  CurrencySheet,
  HelpSheet,
  LanguageSheet,
  PaymentSheet,
  PortsSheet,
  TeamSheet,
  TermsSheet,
  smooth,
} from './profile-sheets';

const CHECKS: Key[] = ['pf.reg', 'pf.licence', 'pf.email'];
const RULE = '#EEEDE4';

type SheetId = 'company' | 'ports' | 'team' | 'payment' | 'language' | 'currency' | 'help' | 'contact' | 'terms';

const SHEET_KEY: Record<SheetId, Key> = {
  company: 'pf.company',
  ports: 'pf.ports',
  team: 'pf.team',
  payment: 'pf.payment',
  language: 'pf.language',
  currency: 'pf.currency',
  help: 'pf.help',
  contact: 'pf.contact',
  terms: 'pf.terms',
};
const sheetTitle = (id: SheetId, t: TFn) => t(SHEET_KEY[id]);

function Row({
  icon,
  label,
  value,
  onPress,
  last,
  right,
  danger,
}: {
  icon: IconName;
  label: string;
  value?: string;
  onPress?: () => void;
  last?: boolean;
  right?: ReactNode;
  danger?: boolean;
}) {
  const color = danger ? theme.colors.danger : theme.colors.primary;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={value ? `${label}, ${value}` : label}
      disabled={!onPress}
      onPress={() => {
        haptic.select();
        onPress?.();
      }}
      style={({ pressed }) => ({
        minHeight: 62,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        opacity: pressed ? 0.65 : 1,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: RULE,
      })}
    >
      <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: danger ? theme.colors.dangerSoft : theme.colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={20} color={color} />
      </View>
      <AppText variant="label" style={{ flex: 1, fontSize: 15, color: danger ? theme.colors.danger : theme.colors.text }}>{label}</AppText>
      {value ? <AppText variant="caption" muted numberOfLines={1} style={{ maxWidth: 140 }}>{value}</AppText> : null}
      {right ?? (onPress && !danger ? <Icon name="next" size={20} color={theme.colors.textMuted} /> : null)}
    </Pressable>
  );
}

function Toggle({ icon, label, value, onChange }: { icon: IconName; label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 20, borderBottomWidth: 1, borderBottomColor: RULE }}>
      <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: theme.colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={18} color={theme.colors.primary} />
      </View>
      <AppText variant="label" style={{ flex: 1, fontSize: 14, color: theme.colors.text }}>{label}</AppText>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} />
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View>
      <AppText variant="caption" muted style={{ fontWeight: '700', letterSpacing: 1.2, marginBottom: 8, marginLeft: 6 }}>{title}</AppText>
      <Surface style={{ paddingVertical: 2, paddingHorizontal: 14 }}>{children}</Surface>
    </View>
  );
}

function Completeness({ share }: { share: number }) {
  const grow = useGrow(share);
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' }}>
      <Animated.View style={{ height: 8, borderRadius: 4, backgroundColor: theme.colors.accent, width: grow.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
    </View>
  );
}

export default function ProfileScreen() {
  const user = useSessionStore((s) => s.user);
  const signOut = useSessionStore((s) => s.signOut);
  const selectBusiness = useSessionStore((s) => s.selectBusiness);

  const t = useT();
  const router = useRouter();
  const prefs = usePrefs();
  const [open, setOpen] = useState<SheetId | null>(null);
  const [shown, setShown] = useState<SheetId>('company');
  const [draftCurrency, setDraftCurrency] = useState<Currency>(prefs.currency);
  const pendingCurrency = useRef<Currency | null>(null);

  const present = (id: SheetId) => {
    setShown(id);
    setOpen(id);
  };
  const close = () => setOpen(null);
  // Switch sheets smoothly: close the current one, then open the next.
  const swap = (id: SheetId) => {
    close();
    setTimeout(() => present(id), 300);
  };

  const name = prefs.company.name || user?.email?.split('@')[0] || 'Your business';
  const filled = Object.values(prefs.company).filter(Boolean).length;
  const share = Math.min(1, 0.6 + filled * 0.1);
  const pct = Math.round(share * 100);
  const portsLabel = prefs.ports.length === 0 ? 'None' : prefs.ports.length === 1 ? prefs.ports[0]! : `${prefs.ports[0]} +${prefs.ports.length - 1}`;

  const replayIntro = () => {
    void setOnboarded(false);
    router.push('/onboarding' as never);
  };

  const toggleNotifications = async (v: boolean) => {
    if (!v) {
      smooth();
      prefs.set({ push: false });
      return;
    }
    if (!(await ensureAlertPermission())) {
      Alert.alert('Notifications are blocked', 'Allow notifications for Expo Go / Makhzan in your phone Settings, then switch this on again.');
      return;
    }
    smooth();
    prefs.set({ push: true });
    void notify('quotes', 'Notifications are on', "You'll hear about quotes, orders and supplier messages here.", '/notifications');
  };

  const toggleKind = async (kind: AlertKind, v: boolean) => {
    const key = kind === 'quotes' ? 'notifyQuotes' : kind === 'orders' ? 'notifyOrders' : 'notifyMessages';
    if (v && !(await ensureAlertPermission())) {
      Alert.alert('Notifications are blocked', 'Allow notifications in your phone Settings to receive these.');
      return;
    }
    prefs.set({ [key]: v });
    if (v) void notify(kind, SAMPLE[kind].title, SAMPLE[kind].body, SAMPLE[kind].href);
  };

  const confirmSignOut = () =>
    Alert.alert('Sign out?', 'You will need to sign in again to see your quotations and orders.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
    ]);

  const content = (() => {
    switch (shown) {
      case 'company': return <CompanySheet onDone={close} />;
      case 'ports': return <PortsSheet onDone={close} />;
      case 'team': return <TeamSheet />;
      case 'payment': return <PaymentSheet onDone={close} />;
      case 'language': return <LanguageSheet onDone={close} />;
      case 'currency':
        return (
          <CurrencySheet
            value={draftCurrency}
            onSelect={(c) => {
              setDraftCurrency(c);
              pendingCurrency.current = c;
              setTimeout(close, 260);
            }}
          />
        );
      case 'help': return <HelpSheet onContact={() => swap('contact')} />;
      case 'contact': return <ContactSheet onDone={close} />;
      case 'terms': return <TermsSheet />;
    }
  })();

  return (
    <>
      <Page bottomSpace={140}>
        <Surface dark style={{ padding: 22, gap: 16, overflow: 'hidden', borderRadius: 32 }}>
          <View style={{ position: 'absolute', right: -50, top: -60, width: 220, height: 220, borderRadius: 110, backgroundColor: theme.colors.primaryRaised }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <View style={{ padding: 3, borderRadius: 40, borderWidth: 2, borderColor: theme.colors.accent }}>
              <Avatar initials={name.slice(0, 2).toUpperCase()} size={70} gold />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <AppText style={{ fontFamily: theme.fonts.display, fontSize: 24, lineHeight: 30, color: '#fff' }} numberOfLines={1}>{name}</AppText>
              <AppText variant="caption" style={{ color: theme.colors.onDark }} numberOfLines={1}>{user?.email}</AppText>
              <View style={{ marginTop: 6 }}><Chip label={t('pf.verifiedBuyer')} tone="gold" /></View>
            </View>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Profile ${pct} percent complete. Edit company details`} onPress={() => present('company')} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <AppText variant="caption" style={{ color: theme.colors.onDark, fontWeight: '600' }}>
                {share >= 1 ? t('pf.complete') : t('pf.completeCta')}
              </AppText>
              <AppText variant="caption" style={{ color: '#fff', fontWeight: '700' }}>{pct}%</AppText>
            </View>
            <Completeness key={pct} share={share} />
          </Pressable>
        </Surface>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          {[['12', t('pf.orders')], ['7', t('pf.suppliers')], ['$1.2M', t('pf.traded')]].map(([n, l]) => (
            <View key={l} style={{ flex: 1, paddingVertical: 14, borderRadius: 24, backgroundColor: '#fff', alignItems: 'center', ...theme.shadows.card }}>
              <AppText style={{ fontFamily: theme.fonts.display, fontSize: 24, lineHeight: 30, color: theme.colors.primary }}>{n}</AppText>
              <AppText variant="caption" muted>{l}</AppText>
            </View>
          ))}
        </View>

        <Section title={t('pf.verification')}>
          {CHECKS.map((c, i) => (
            <View key={c} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: i < CHECKS.length - 1 ? 1 : 0, borderBottomColor: RULE }}>
              <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="check" size={14} color="#fff" />
              </View>
              <AppText variant="label" style={{ flex: 1, fontSize: 15 }}>{t(c)}</AppText>
              <AppText variant="caption" style={{ color: theme.colors.leaf, fontWeight: '700' }}>{t('pf.verified')}</AppText>
            </View>
          ))}
        </Section>

        <Section title={t('pf.business')}>
          <Row icon="business" label={t('pf.company')} value={prefs.company.name || t('pf.addDetails')} onPress={() => present('company')} />
          <Row icon="pin" label={t('pf.ports')} value={portsLabel} onPress={() => present('ports')} />
          <Row icon="people" label={t('pf.team')} value={String(prefs.team.length)} onPress={() => present('team')} />
          <Row icon="card" label={t('pf.payment')} value={PAYMENT_TERMS[prefs.payment].label.split(' (')[0]} onPress={() => present('payment')} last />
        </Section>

        <Section title={t('pf.preferences')}>
          <Row
            icon="bell"
            label={t('pf.notifications')}
            last={!prefs.push}
            right={
              <Switch accessibilityLabel="Notifications" value={prefs.push} onValueChange={(v) => void toggleNotifications(v)} />
            }
          />
          {prefs.push ? (
            <>
              <Toggle icon="doc" label={t('pf.nQuotes')} value={prefs.notifyQuotes} onChange={(v) => void toggleKind('quotes', v)} />
              <Toggle icon="ship" label={t('pf.nOrders')} value={prefs.notifyOrders} onChange={(v) => void toggleKind('orders', v)} />
              <Toggle icon="chat" label={t('pf.nMessages')} value={prefs.notifyMessages} onChange={(v) => void toggleKind('messages', v)} />
            </>
          ) : null}
          <Row icon="globe" label={t('pf.language')} value={LANGUAGES[prefs.language].split(' (')[0]} onPress={() => present('language')} />
          <Row
            icon="card"
            label={t('pf.currency')}
            value={`${prefs.currency} · ${CURRENCIES[prefs.currency].label}`}
            onPress={() => {
              setDraftCurrency(prefs.currency);
              present('currency');
            }}
            last
          />
        </Section>

        <Section title={t('pf.support')}>
          <Row icon="help" label={t('pf.help')} onPress={() => present('help')} />
          <Row icon="chat" label={t('pf.contact')} onPress={() => present('contact')} />
          <Row icon="ship" label="Replay welcome tour" onPress={replayIntro} />
          <Row icon="shield" label={t('pf.terms')} onPress={() => present('terms')} last />
        </Section>

        <Section title={t('pf.account')}>
          <Row icon="business" label={t('pf.switch')} onPress={() => selectBusiness(null)} />
          <Row icon="logout" label={t('pf.signOut')} onPress={confirmSignOut} danger last />
        </Section>

        <AppText variant="caption" muted center>Makhzan Buyer · version 0.1</AppText>
      </Page>

      <Sheet
        visible={open !== null}
        title={sheetTitle(shown, t)}
        onClose={close}
        onClosed={() => {
          // Apply a new currency only after the sheet has gone, so prices re-render calmly.
          if (pendingCurrency.current) {
            prefs.set({ currency: pendingCurrency.current });
            pendingCurrency.current = null;
          }
        }}
      >
        {content}
      </Sheet>
    </>
  );
}
