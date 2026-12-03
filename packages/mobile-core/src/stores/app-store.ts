import { create } from 'zustand';

type ApiStatus = 'unknown' | 'online' | 'offline';

interface AppState {
  apiStatus: ApiStatus;
  setApiStatus: (status: ApiStatus) => void;
}

/**
 * Client-side UI state only. Server data belongs in TanStack Query; business rules in the API.
 * Add further stores (e.g. session) in this folder, one file per concern.
 */
export const useAppStore = create<AppState>((set) => ({
  apiStatus: 'unknown',
  setApiStatus: (apiStatus) => set({ apiStatus }),
}));
