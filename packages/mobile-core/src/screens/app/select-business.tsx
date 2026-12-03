import { ACCOUNT_TYPES } from '@makhzan/shared';
import { useRouter } from 'expo-router';
import { Alert, AppText, Button, Card, Loading, Screen } from '../../components/ui';
import { useMemberships } from '../../features/auth/use-memberships';
import { useSessionStore } from '../../stores/session-store';

export default function SelectBusinessScreen() {
  const router = useRouter();
  const memberships = useMemberships();
  const selectBusiness = useSessionStore((s) => s.selectBusiness);

  if (memberships.isPending) return <Loading label="Loading your businesses" />;
  const active = (memberships.data ?? []).filter((m) => m.myMembershipStatus === 'ACTIVE');

  return (
    <Screen scroll>
      <AppText variant="title">Choose a business</AppText>
      <AppText muted>You belong to several businesses. Pick the one to work in.</AppText>
      {memberships.isError ? (
        <Alert tone="error" message="We could not load your businesses." />
      ) : null}
      {active.map((b) => (
        <Card key={b.id}>
          <AppText variant="heading">{b.displayName ?? b.legalName}</AppText>
          <AppText muted>
            {b.businessType === 'BOTH' ? 'Buyer & supplier' : ACCOUNT_TYPES[b.businessType].title} ·{' '}
            {b.country}
          </AppText>
          <Button
            title="Open"
            onPress={() => {
              selectBusiness(b.id);
              router.replace('/(app)');
            }}
          />
        </Card>
      ))}
      <Button
        title="Create another business"
        variant="secondary"
        onPress={() => router.push('/(app)/create-business')}
      />
    </Screen>
  );
}
