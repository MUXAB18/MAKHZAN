import { useState } from 'react';
import { Alert, Animated, Pressable, Switch, View } from 'react-native';
import {
  AppText,
  Avatar,
  Chip,
  Icon,
  Surface,
  theme,
  useGrow,
  useSessionStore,
  type IconName,
} from '@makhzan/mobile-core';
import { Page } from '../components/Page';

const CHECKS = ['Business registration', 'Trade licence', 'Work email confirmed'];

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
  right?: React.ReactNode;
  danger?: boolean;
}) {
  const color = danger ? theme.colors.danger : theme.colors.primary;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 60,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        opacity: pressed ? 0.7 : 1,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: '#EEEDE4',
      })}
    >
      <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: danger ? theme.colors.dangerSoft : theme.colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={20} color={color} />
      </View>
      <AppText variant="label" style={{ flex: 1, fontSize: 15, color: danger ? theme.colors.danger : theme.colors.text }}>{label}</AppText>
      {value ? <AppText variant="caption" muted>{value}</AppText> : null}
      {right ?? (onPress && !danger ? <Icon name="next" size={20} color={theme.colors.textMuted} /> : null)}
    </Pressable>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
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
  const [notify, setNotify] = useState(true);
  const name = user?.email?.split('@')[0] ?? 'Your business';

  const confirmSignOut = () =>
    Alert.alert('Sign out?', 'You will need to sign in again to see your quotations and orders.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
    ]);

  return (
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
            <View style={{ marginTop: 6 }}><Chip label="Verified buyer" tone="gold" /></View>
          </View>
        </View>
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <AppText variant="caption" style={{ color: theme.colors.onDark, fontWeight: '600' }}>Profile complete</AppText>
            <AppText variant="caption" style={{ color: '#fff', fontWeight: '700' }}>85%</AppText>
          </View>
          <Completeness share={0.85} />
        </View>
      </Surface>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[['12', 'Orders'], ['7', 'Suppliers'], ['$1.2M', 'Traded']].map(([n, l]) => (
          <View key={l} style={{ flex: 1, paddingVertical: 14, borderRadius: 24, backgroundColor: '#fff', alignItems: 'center', ...theme.shadows.card }}>
            <AppText style={{ fontFamily: theme.fonts.display, fontSize: 24, lineHeight: 30, color: theme.colors.primary }}>{n}</AppText>
            <AppText variant="caption" muted>{l}</AppText>
          </View>
        ))}
      </View>

      <Section title="VERIFICATION">
        {CHECKS.map((c, i) => (
          <View key={c} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: i < CHECKS.length - 1 ? 1 : 0, borderBottomColor: '#EEEDE4' }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="check" size={14} color="#fff" />
            </View>
            <AppText variant="label" style={{ flex: 1, fontSize: 15 }}>{c}</AppText>
            <AppText variant="caption" style={{ color: theme.colors.leaf, fontWeight: '700' }}>Verified</AppText>
          </View>
        ))}
      </Section>

      <Section title="BUSINESS">
        <Row icon="business" label="Company details" onPress={() => undefined} />
        <Row icon="pin" label="Delivery ports" value="Jebel Ali" onPress={() => undefined} />
        <Row icon="people" label="Team members" value="3" onPress={() => undefined} />
        <Row icon="card" label="Payment methods" onPress={() => undefined} last />
      </Section>

      <Section title="PREFERENCES">
        <Row
          icon="bell"
          label="Notifications"
          right={<Switch accessibilityLabel="Notifications" value={notify} onValueChange={setNotify} trackColor={{ false: '#D2D8CE', true: theme.colors.primary }} thumbColor="#fff" />}
        />
        <Row icon="globe" label="Language" value="English" onPress={() => undefined} />
        <Row icon="card" label="Currency" value="USD" onPress={() => undefined} last />
      </Section>

      <Section title="SUPPORT">
        <Row icon="help" label="Help centre" onPress={() => undefined} />
        <Row icon="chat" label="Contact Makhzan" onPress={() => undefined} />
        <Row icon="shield" label="Terms and privacy" onPress={() => undefined} last />
      </Section>

      <Section title="ACCOUNT">
        <Row icon="business" label="Switch business" onPress={() => selectBusiness(null)} />
        <Row icon="logout" label="Sign out" onPress={confirmSignOut} danger last />
      </Section>

      <AppText variant="caption" muted center>Makhzan Buyer · version 0.1</AppText>
    </Page>
  );
}
