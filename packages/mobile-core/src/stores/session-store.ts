import { ApiError } from '@makhzan/api-client';
import type { AuthUser } from '@makhzan/shared';
import { create } from 'zustand';
import { queryClient } from '../lib/query-client';
import { sessionManager, setSessionEndedListener } from '../lib/session';

export type SessionStatus = 'restoring' | 'signed-out' | 'signed-in' | 'offline';

interface SessionState {
  status: SessionStatus;
  user: AuthUser | null;
  /** Why the session ended without the user asking (shown once on the welcome/login screens). */
  endedReason: 'expired' | 'revoked' | null;
  selectedBusinessId: string | null;
  restore: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: (idToken: string) => Promise<void>;
  signOut: () => Promise<void>;
  selectBusiness: (id: string | null) => void;
  dismissEndedReason: () => void;
}

/**
 * Session STATE only: who is signed in. Tokens are never stored here (they stay inside
 * `sessionManager`/SecureStore), so nothing sensitive sits in global state.
 */
export const useSessionStore = create<SessionState>((set) => {
  setSessionEndedListener((reason) => {
    queryClient.clear();
    set({
      status: 'signed-out',
      user: null,
      selectedBusinessId: null,
      endedReason: reason === 'user' ? null : reason,
    });
  });

  return {
    status: 'restoring',
    user: null,
    endedReason: null,
    selectedBusinessId: null,

    async restore() {
      set({ status: 'restoring' });
      try {
        const user = await sessionManager.restore();
        set(user ? { status: 'signed-in', user } : { status: 'signed-out', user: null });
      } catch (error) {
        // Offline (or the API is down): keep the stored session and let the user retry.
        set({ status: error instanceof ApiError ? 'signed-out' : 'offline' });
      }
    },

    async signIn(email, password) {
      const user = await sessionManager.signIn(email, password);
      set({ status: 'signed-in', user, endedReason: null });
    },

    async signInWithGoogle(idToken) {
      const user = await sessionManager.signInWithGoogle(idToken);
      set({ status: 'signed-in', user, endedReason: null });
    },

    async signOut() {
      await sessionManager.signOut();
      queryClient.clear();
      set({ status: 'signed-out', user: null, selectedBusinessId: null, endedReason: null });
    },

    selectBusiness: (selectedBusinessId) => set({ selectedBusinessId }),
    dismissEndedReason: () => set({ endedReason: null }),
  };
});
