import { toUserError, type UserFacingError } from '@makhzan/api-client';
import { useMutation } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';

/**
 * A TanStack mutation whose failures are already translated into safe, friendly errors, and whose
 * in-flight request is aborted when the screen unmounts (request cancellation).
 */
export function useAuthMutation<TVariables, TData>(
  call: (variables: TVariables, signal: AbortSignal) => Promise<TData>,
) {
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  const mutation = useMutation<TData, UserFacingError, TVariables>({
    mutationFn: async (variables) => {
      controller.current?.abort();
      controller.current = new AbortController();
      try {
        return await call(variables, controller.current.signal);
      } catch (error) {
        throw toUserError(error);
      }
    },
  });
  // Stable reference: lets screens call it from effects without re-triggering them.
  const { mutateAsync } = mutation;
  const run = useCallback((variables: TVariables) => mutateAsync(variables), [mutateAsync]);
  return { ...mutation, run };
}
