import { StateView } from '../../components/ui';

/** Route error boundary: shown when a screen throws while rendering. */
export function AppErrorScreen({ error, retry }: { error: Error; retry: () => void | Promise<void> }) {
  return (
    <StateView
      fill
      tone="error"
      icon="warning"
      title="Something went wrong"
      message={__DEV__ ? error.message : 'An unexpected error occurred. Please try again.'}
      action={{ label: 'Try again', onPress: () => void retry() }}
    />
  );
}
