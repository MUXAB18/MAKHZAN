import { publicApi } from '@/lib/api';

/** Compact live API/database indicator (no data is fabricated). */
export async function ApiStatusPill() {
  const health = await publicApi.health().catch(() => null);
  const ok = health?.status === 'ok';
  const tone = ok
    ? 'bg-brand-50 text-forest-800'
    : health
      ? 'bg-warning-50 text-warning-700'
      : 'bg-danger-50 text-danger-700';
  const dot = ok ? 'bg-brand-500' : health ? 'bg-warning-600' : 'bg-danger-600';

  return (
    <span
      title={health ? `Database ${health.database}` : 'Could not reach the API'}
      className={`hidden items-center gap-2 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium xl:inline-flex ${tone}`}
    >
      <span className={`h-2 w-2 rounded-full ${dot}`} />
      {health ? `API ${health.status}` : 'API unreachable'}
    </span>
  );
}
