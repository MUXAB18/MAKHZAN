import { describe, expect, it } from 'vitest';
import { redirectFor } from './route';

describe('redirectFor (protected route groups)', () => {
  it('keeps signed-out visitors out of the app and sends them to welcome', () => {
    expect(redirectFor('signed-out', 'app')).toBe('/(auth)/welcome');
    expect(redirectFor('signed-out', 'auth')).toBeNull();
  });

  it('keeps signed-in users out of the auth screens', () => {
    expect(redirectFor('signed-in', 'auth')).toBe('/(app)');
    expect(redirectFor('signed-in', 'app')).toBeNull();
  });

  it('never redirects while the session is being restored or the device is offline', () => {
    for (const status of ['restoring', 'offline'] as const) {
      expect(redirectFor(status, 'app')).toBeNull();
      expect(redirectFor(status, 'auth')).toBeNull();
    }
  });
});
