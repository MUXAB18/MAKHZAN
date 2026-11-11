import { APP_NAME } from '@makhzan/shared';
import { PageShell } from '@makhzan/ui';

export default function HomePage() {
  return (
    <PageShell
      title={APP_NAME}
      subtitle="B2B agricultural export marketplace connecting Pakistani suppliers with Gulf buyers."
    />
  );
}
