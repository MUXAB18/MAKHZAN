import * as SecureStore from 'expo-secure-store';

const KEY = 'makhzan.onboarded.v1';

/** Whether this device has seen the intro slides. Fails open (treated as seen) if storage breaks. */
export async function hasOnboarded(): Promise<boolean> {
  try {
    return (await SecureStore.getItemAsync(KEY)) === '1';
  } catch {
    return true;
  }
}

export async function setOnboarded(done: boolean): Promise<void> {
  try {
    if (done) await SecureStore.setItemAsync(KEY, '1');
    else await SecureStore.deleteItemAsync(KEY);
  } catch {
    // Non-critical: worst case the intro shows again.
  }
}
