import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { queryClient } from '../lib/query-client';
import { useSessionStore } from '../stores/session-store';

/** Restores the stored session once, when the app starts. */
function SessionBootstrap({ children }: { children: ReactNode }) {
  const restore = useSessionStore((s) => s.restore);
  useEffect(() => {
    void restore();
  }, [restore]);
  return <>{children}</>;
}

/** Add new global providers here so the route layout stays minimal. */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionBootstrap>{children}</SessionBootstrap>
    </QueryClientProvider>
  );
}
