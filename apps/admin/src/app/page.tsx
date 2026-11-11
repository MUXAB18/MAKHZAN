import { APP_NAME } from '@makhzan/shared';
import { PageShell } from '@makhzan/ui';

export default function HomePage() {
  return <PageShell title={`${APP_NAME} Admin`} subtitle="Internal operations console." />;
}
