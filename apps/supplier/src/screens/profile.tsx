import { useRouter } from 'expo-router';
import { Alert, Pressable, View } from 'react-native';
import { AppText, Avatar, Chip, Icon, Surface, theme, useMyProducts, useOrders, useSessionStore, type IconName } from '@makhzan/mobile-core';
import { Page } from '../components/Page';

function Row({ icon, label, hint, onPress, danger, last, right }: { icon: IconName; label: string; hint?: string; onPress?: () => void; danger?: boolean; last?: boolean; right?: React.ReactNode }) {
  const color = danger ? theme.colors.danger : theme.colors.primary;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={!onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, borderBottomWidth: last ? 0 : 1, borderBottomColor: '#EEEDE4', opacity: pressed ? 0.6 : 1 })}>
      <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: danger ? theme.colors.dangerSoft : theme.colors.primarySoft }}>
        <Icon name={icon} size={20} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="label" style={{ fontSize: 16, color: danger ? theme.colors.danger : theme.colors.text }}>{label}</AppText>
        {hint ? <AppText variant="caption" muted>{hint}</AppText> : null}
      </View>
      {right ?? (onPress && !danger ? <Icon name="next" size={18} color={theme.colors.textMuted} /> : null)}
    </Pressable>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const user = useSessionStore((s) => s.user);
  const signOut = useSessionStore((s) => s.signOut);
  const selectBusiness = useSessionStore((s) => s.selectBusiness);
  const listings = useMyProducts().data ?? [];
  const orders = useOrders().data ?? [];
  const name = user?.fullName ?? 'Supplier';
  const soon = (what: string) => Alert.alert(what, 'This section is coming soon.');

  return (
    <Page title="Account">
      <Surface dark style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18, borderRadius: 30 }}>
        <Avatar initials={name.slice(0, 1).toUpperCase()} size={60} gold />
        <View style={{ flex: 1, gap: 4 }}>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 22, lineHeight: 28, color: '#fff' }} numberOfLines={1}>{name}</AppText>
          <AppText variant="caption" style={{ color: theme.colors.onDark }} numberOfLines={1}>{user?.email ?? ''}</AppText>
          <Chip label="Verified supplier" tone="gold" />
        </View>
      </Surface>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[
          ['Products', String(listings.length)],
          ['Orders', String(orders.length)],
          ['Delivered', String(orders.filter((o) => o.status === 'DELIVERED').length)],
        ].map(([k, v]) => (
          <View key={k} style={{ flex: 1, padding: 14, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', ...theme.shadows.card }}>
            <AppText style={{ fontFamily: theme.fonts.display, fontSize: 24, lineHeight: 30, color: theme.colors.primary }}>{v}</AppText>
            <AppText variant="caption" muted>{k}</AppText>
          </View>
        ))}
      </View>

      <Surface>
        <Row icon="business" label="Company profile" hint="Name, address, certifications" onPress={() => soon('Company profile')} />
        <Row icon="shield" label="Verification" hint="Documents and trade licence" onPress={() => soon('Verification')} />
        <Row icon="card" label="Payouts" hint="Bank account for escrow releases" onPress={() => soon('Payouts')} />
        <Row icon="people" label="Switch business" onPress={() => { selectBusiness(null); router.replace('/select-business' as never); }} last />
      </Surface>

      <Surface>
        <Row icon="bell" label="Notifications" onPress={() => router.push('/notifications' as never)} />
        <Row icon="chat" label="Messages" onPress={() => router.push('/messages' as never)} />
        <Row icon="help" label="Help and support" onPress={() => soon('Help and support')} />
        <Row
          icon="logout"
          label="Sign out"
          danger
          last
          onPress={() =>
            Alert.alert('Sign out?', 'You will need to sign in again.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
            ])
          }
        />
      </Surface>
    </Page>
  );
}
