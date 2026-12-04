/** Indicative commodity prices in USD per metric tonne, with a deterministic price history. */
export type Range = 7 | 30 | 90;
export type PriceCategory = 'Rice' | 'Fruit' | 'Spices' | 'Citrus';

export interface Commodity {
  id: string;
  label: string;
  grade: string;
  category: PriceCategory;
  emoji: string;
  tint: string;
  price: number;
  /** Net move over each range, in percent (drives the history so the numbers agree). */
  trend: Record<Range, number>;
}

export const COMMODITIES: Commodity[] = [
  { id: 'basmati-1121', label: 'Basmati 1121', grade: 'Extra long grain', category: 'Rice', emoji: '🌾', tint: '#EFE5BF', price: 1185, trend: { 7: 2.4, 30: 5.1, 90: 8.7 } },
  { id: 'basmati-sk', label: 'Super Kernel Basmati', grade: 'Aged, 8.3 mm', category: 'Rice', emoji: '🌾', tint: '#EFE5BF', price: 1090, trend: { 7: 0.8, 30: 2.2, 90: 4.1 } },
  { id: 'sella', label: 'Sella Basmati', grade: 'Parboiled', category: 'Rice', emoji: '🌾', tint: '#EFE5BF', price: 1135, trend: { 7: 1.5, 30: 3.6, 90: 6.2 } },
  { id: 'irri6', label: 'IRRI-6 White', grade: '5% broken', category: 'Rice', emoji: '🍚', tint: '#EFE5BF', price: 520, trend: { 7: -0.6, 30: -1.8, 90: -3.4 } },
  { id: 'sindhri', label: 'Sindhri mango', grade: 'Grade A', category: 'Fruit', emoji: '🥭', tint: '#F7D9A0', price: 980, trend: { 7: -1.1, 30: -4.6, 90: 3.2 } },
  { id: 'chaunsa', label: 'Chaunsa mango', grade: 'Grade A', category: 'Fruit', emoji: '🥭', tint: '#F7D9A0', price: 1120, trend: { 7: -2.3, 30: -6.1, 90: 1.4 } },
  { id: 'chilli', label: 'Red chilli', grade: 'Whole, dried', category: 'Spices', emoji: '🌶️', tint: '#F4C7BC', price: 2200, trend: { 7: 0.6, 30: 2.9, 90: 7.5 } },
  { id: 'turmeric', label: 'Turmeric', grade: 'Finger, polished', category: 'Spices', emoji: '🌿', tint: '#F4C7BC', price: 1850, trend: { 7: 1.9, 30: 4.4, 90: 9.8 } },
  { id: 'kinnow', label: 'Kinnow citrus', grade: 'Export grade', category: 'Citrus', emoji: '🍊', tint: '#F9E3A6', price: 640, trend: { 7: 3.2, 30: 9.4, 90: 15.1 } },
];

/** Small seeded generator so the same chart is drawn every time. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** `range` daily points ending exactly at today's price and starting at price / (1 + trend). */
export function series(c: Commodity, range: Range): number[] {
  const rand = rng(hash(c.id) + range);
  const start = c.price / (1 + c.trend[range] / 100);
  const n = range;
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    const base = start + (c.price - start) * t;
    const wobble = i === 0 || i === n - 1 ? 0 : (rand() - 0.5) * c.price * 0.018;
    return Math.round(base + wobble);
  });
}

export const changeOf = (c: Commodity, range: Range) => c.trend[range];

export interface Stats {
  high: number;
  low: number;
  avg: number;
}
export const statsOf = (data: number[]): Stats => ({
  high: Math.max(...data),
  low: Math.min(...data),
  avg: Math.round(data.reduce((a, b) => a + b, 0) / data.length),
});

/** Date label for point `i` of a `range`-day series ending today. */
export function dayLabel(i: number, range: Range): string {
  const d = new Date();
  d.setDate(d.getDate() - (range - 1 - i));
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export const HOME_BOARD = ['basmati-1121', 'sindhri', 'chilli', 'kinnow']
  .map((id) => COMMODITIES.find((c) => c.id === id)!)
  .filter(Boolean);
