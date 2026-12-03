import { SessionManager } from '@makhzan/api-client';
import * as SecureStore from 'expo-secure-store';
import { env } from '../config/env';
import { createSecureSessionStorage } from './secure-session-storage';

type EndedListener = (reason: 'user' | 'expired' | 'revoked') => void;
let onEnded: EndedListener = () => undefined;
/** The session store registers here to learn when the server ended the session. */
export const setSessionEndedListener = (listener: EndedListener) => {
  onEnded = listener;
};

/**
 * The ONLY holder of tokens in the mobile app. Tokens live in the keychain (SecureStore) and in
 * this object's memory; they are not copied into React state, stores or logs.
 */
export const sessionManager = new SessionManager({
  baseUrl: env.apiUrl,
  clientType: 'MOBILE',
  storage: createSecureSessionStorage(SecureStore, {
    // Not backed up, not readable while the device is locked.
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  }),
  onSignedOut: (reason) => onEnded(reason),
});
