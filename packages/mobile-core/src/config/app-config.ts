import type { AccountIntent } from '@makhzan/shared';

/** What differs between the Buyer and the Supplier app. Everything else is shared. */
export interface MobileAppConfig {
  /** The side of the marketplace this app serves; it also fixes the type of business created. */
  role: AccountIntent;
  /** Display name, e.g. "Makhzan Buyer". */
  appName: string;
  /** Where signed-in users with a business land (the app's own tabs). Defaults to a placeholder. */
  homeHref?: string;
}

let current: MobileAppConfig | null = null;

/** Called once from each app's root layout, before any screen renders. */
export function setAppConfig(config: MobileAppConfig): void {
  current = config;
}

export function getAppConfig(): MobileAppConfig {
  if (!current) throw new Error('setAppConfig() must be called in the app root layout first.');
  return current;
}
