import { AppText, Card } from '../../components/ui';
import { env } from '../../config/env';
import { useHealth } from './use-health';

/** Connectivity indicator proving the app -> API-client -> backend path works. */
export function HealthStatusCard() {
  const { data, isPending, isError, error } = useHealth();

  return (
    <Card>
      <AppText variant="heading">API connection</AppText>
      <AppText muted>{env.apiUrl}</AppText>
      {isPending ? <AppText>Checking…</AppText> : null}
      {data ? (
        <AppText>
          Status: {data.status} · database {data.database}
        </AppText>
      ) : null}
      {isError ? <AppText muted>Unreachable: {error.message}</AppText> : null}
    </Card>
  );
}
