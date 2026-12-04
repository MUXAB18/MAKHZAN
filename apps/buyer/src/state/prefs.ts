import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

export type Currency = 'USD' | 'AED' | 'EUR' | 'GBP' | 'PKR';
export type Language = 'en' | 'rur' | 'ur';

/** Indicative display rates from USD. Prices in the catalogue are quoted in USD. */
export const CURRENCIES: Record<Currency, { label: string; prefix: string; rate: number }> = {
  USD: { label: 'US dollar', prefix: '$', rate: 1 },
  AED: { label: 'UAE dirham', prefix: 'AED ', rate: 3.67 },
  EUR: { label: 'Euro', prefix: '€', rate: 0.92 },
  GBP: { label: 'British pound', prefix: '£', rate: 0.79 },
  PKR: { label: 'Pakistani rupee', prefix: 'Rs ', rate: 280 },
};

export const LANGUAGES: Record<Language, string> = { en: 'English', rur: 'Roman Urdu', ur: 'اردو (Urdu)' };

export const PORTS = ['Jebel Ali', 'Dubai', 'Jeddah', 'Dammam', 'Rotterdam', 'Felixstowe', 'Singapore', 'Mombasa'] as const;

export const PAYMENT_TERMS = {
  tt: { label: 'Bank transfer (T/T)', hint: 'Pay by SWIFT transfer, often part in advance and the balance on documents.' },
  lc: { label: 'Letter of credit', hint: 'Your bank guarantees payment once the supplier meets the shipping terms.' },
  cad: { label: 'Cash against documents', hint: 'You pay when the shipping documents are presented.' },
} as const;
export type PaymentTerm = keyof typeof PAYMENT_TERMS;

export interface Company {
  name: string;
  country: string;
  phone: string;
  taxId: string;
}
export interface Member {
  id: string;
  email: string;
  role: 'Owner' | 'Admin' | 'Viewer';
  pending?: boolean;
}
export interface Ticket {
  id: string;
  topic: string;
  message: string;
  at: number;
}

const DEFAULTS = {
  push: true,
  notifyQuotes: true,
  notifyOrders: true,
  notifyMessages: true,
  language: 'en' as Language,
  currency: 'USD' as Currency,
  ports: ['Jebel Ali'] as string[],
  payment: 'tt' as PaymentTerm,
  company: { name: '', country: '', phone: '', taxId: '' } as Company,
  team: [
    { id: 'm1', email: 'You', role: 'Owner' },
    { id: 'm2', email: 'procurement@yourcompany.com', role: 'Admin' },
    { id: 'm3', email: 'finance@yourcompany.com', role: 'Viewer' },
  ] as Member[],
  tickets: [] as Ticket[],
};

type Persisted = typeof DEFAULTS;

interface PrefsState extends Persisted {
  hydrated: boolean;
  set: (patch: Partial<Persisted>) => void;
}

const KEY = 'makhzan.buyer.prefs.v1';

export const usePrefs = create<PrefsState>((set) => ({
  hydrated: false,
  ...DEFAULTS,
  set: (patch) => set(patch),
}));

let timer: ReturnType<typeof setTimeout> | undefined;
usePrefs.subscribe((s) => {
  if (!s.hydrated) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    const { hydrated: _h, set: _s, ...data } = s;
    SecureStore.setItemAsync(KEY, JSON.stringify(data)).catch(() => undefined);
  }, 250);
});

/** Loads saved preferences once at startup; falls back to defaults if nothing valid is stored. */
SecureStore.getItemAsync(KEY)
  .then((raw) => {
    const saved = raw ? (JSON.parse(raw) as Partial<Persisted>) : {};
    // Drop a language that no longer exists (older builds offered Arabic).
    if (saved.language && !(saved.language in LANGUAGES)) delete saved.language;
    usePrefs.setState({ ...DEFAULTS, ...saved, hydrated: true });
  })
  .catch(() => usePrefs.setState({ hydrated: true }));

/** Subscribe a screen to currency changes so its prices re-render. */
export const useCurrency = () => usePrefs((s) => s.currency);
