import { resolveDestination, type BusinessSummary } from '@makhzan/shared';
import { Redirect } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Alert, AppText, Button, Card, Loading, Screen } from '../../components/ui';
import { getAppConfig } from '../../config/app-config';
import { useMemberships } from '../../features/auth/use-memberships';
import { HealthStatusCard } from '../../features/health';
import { useSessionStore } from '../../stores/session-store';
import { theme } from '../../theme';

/** Post-login router: onboarding, business selection, or the buyer/supplier area placeholder. */
export default function AppIndex() {
  const memberships = useMemberships();
  const { role } = getAppConfig();
  const selectedBusinessId = useSessionStore((s) => s.selectedBusinessId);

  if (memberships.isPending) return <Loading label="Loading your businesses" />;
  if (memberships.isError) {
    return (
      <Screen centered>
        <AppText variant="heading" center>
          We could not load your businesses
        </AppText>
        <Alert tone="error" message="Check your connection and try again." />
        <Button title="Try again" onPress={() => void memberships.refetch()} />
        <SignOutButton />
      </Screen>
    );
  }

  const destination = resolveDestination(memberships.data, {
    selectedBusinessId,
    preferredType: role,
  });
  if (destination.kind === 'onboarding') return <Redirect href="/(app)/create-business" />;
  if (destination.kind === 'select-business') return <Redirect href="/(app)/select-business" />;
  const { homeHref } = getAppConfig();
  if (homeHref) return <Redirect href={homeHref as never} />;
  return <AreaPlaceholder business={destination.business} />;
}

function SignOutButton() {
  const signOut = useSessionStore((s) => s.signOut);
  return <Button title="Sign out" variant="ghost" onPress={() => void signOut()} />;
}

/** Routing placeholder: the real buyer/supplier experience arrives in a later phase. */
function AreaPlaceholder({ business }: { business: BusinessSummary }) {
  const user = useSessionStore((s) => s.user);
  const selectBusiness = useSessionStore((s) => s.selectBusiness);
  return (
    <Screen scroll>
      <AppText variant="title">{getAppConfig().appName}</AppText>
      <AppText muted>Signed in as {user?.email}</AppText>
      <Card>
        <AppText variant="heading">{business.displayName ?? business.legalName}</AppText>
        <AppText muted>
          {business.country} · verification:{' '}
          {business.verificationStatus.replace(/_/g, ' ').toLowerCase()}
        </AppText>
        <View style={styles.gap} />
        <AppText muted>
          Your business is set up. The tools for this area are being built and will appear here.
        </AppText>
      </Card>
      <Button title="Switch business" variant="secondary" onPress={() => selectBusiness(null)} />
      <HealthStatusCard />
      <SignOutButton />
    </Screen>
  );
}

const styles = StyleSheet.create({ gap: { height: theme.spacing.sm } });
