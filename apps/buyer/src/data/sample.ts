import type { ProductKind } from '@makhzan/mobile-core';
import { CURRENCIES, usePrefs } from '../state/prefs';

/** Sample marketplace data until the products, quotations, orders and chat APIs exist. */
export interface Product {
  id: string;
  name: string;
  kind: ProductKind;
  category: 'Rice' | 'Fruit' | 'Spices' | 'Citrus';
  supplier: string;
  initials: string;
  city: string;
  priceFrom: number;
  priceTo: number;
  moq: number;
  leadTime: string;
  origin: string;
  packaging: string;
  rating: number;
  reviews: number;
  verified: boolean;
  tag?: string;
}

export const PRODUCTS: Product[] = [
  { id: 'rice-1121', name: '1121 Basmati Rice, extra long grain', kind: 'rice', category: 'Rice', supplier: 'Punjab Agro Exports', initials: 'PA', city: 'Lahore', priceFrom: 1150, priceTo: 1240, moq: 25, leadTime: '14–21 days', origin: 'Punjab', packaging: '25 kg bags' , rating: 4.9, reviews: 128, verified: true, tag: 'Top rated' },
  { id: 'mango-sindhri', name: 'Sindhri Mangoes, grade A', kind: 'mango', category: 'Fruit', supplier: 'Sindh Fresh Co.', initials: 'SF', city: 'Mirpurkhas', priceFrom: 940, priceTo: 1020, moq: 10, leadTime: '7–10 days', origin: 'Sindh', packaging: '5 kg cartons' , rating: 4.7, reviews: 86, verified: true, tag: 'Seasonal' },
  { id: 'chilli-whole', name: 'Red chilli, whole dried', kind: 'chilli', category: 'Spices', supplier: 'Kunri Spice House', initials: 'KS', city: 'Kunri', priceFrom: 2100, priceTo: 2300, moq: 5, leadTime: '10–14 days', origin: 'Sindh', packaging: '20 kg sacks' , rating: 4.6, reviews: 54, verified: true },
  { id: 'kinnow', name: 'Kinnow citrus, export grade', kind: 'citrus', category: 'Citrus', supplier: 'Sargodha Orchards', initials: 'SO', city: 'Sargodha', priceFrom: 620, priceTo: 700, moq: 20, leadTime: '7–12 days', origin: 'Punjab', packaging: '10 kg cartons' , rating: 4.8, reviews: 97, verified: true, tag: 'Best value' },
];

export const CATEGORIES = ['All', 'Rice', 'Fruit', 'Spices', 'Citrus'] as const;

export function productById(id: string | undefined): Product {
  return PRODUCTS.find((p) => p.id === id) ?? PRODUCTS[0]!;
}

/** Formats a USD amount in the buyer's chosen display currency. */
export const money = (n: number) => {
  const c = CURRENCIES[usePrefs.getState().currency];
  return `${c.prefix}${Math.round(n * c.rate).toLocaleString('en-US')}`;
};

export type QuoteStatus = 'ready' | 'waiting' | 'past';

export interface Quote {
  id: string;
  product: Product;
  qty: number;
  terms: 'FOB' | 'CFR' | 'CIF';
  total: number;
  left: string;
  urgent: boolean;
  /** Share of the offer's validity already used (0..1). */
  used: number;
  status: QuoteStatus;
  note?: string;
}

export const QUOTES: Quote[] = [
  { id: 'q1', product: PRODUCTS[0]!, qty: 100, terms: 'CIF', total: 118500, left: '2 days left', urgent: true, used: 0.72, status: 'ready' },
  { id: 'q2', product: PRODUCTS[1]!, qty: 20, terms: 'FOB', total: 19600, left: '6 days left', urgent: false, used: 0.15, status: 'ready' },
  { id: 'q3', product: PRODUCTS[2]!, qty: 10, terms: 'CFR', total: 0, left: 'Sent today', urgent: false, used: 0, status: 'waiting', note: 'Kunri Spice House usually replies within a day.' },
  { id: 'q4', product: PRODUCTS[3]!, qty: 40, terms: 'CIF', total: 26800, left: 'Accepted', urgent: false, used: 1, status: 'past', note: 'Became order MK-2031' },
];

export const ORDERS = [
  { id: 'MK-2041', product: PRODUCTS[0]!, qty: 100, total: 118500, status: 'In transit', progress: 0.6, eta: '14 Jan', stage: 2 },
  { id: 'MK-2038', product: PRODUCTS[1]!, qty: 20, total: 19600, status: 'Preparing', progress: 0.1, eta: '2 Feb', stage: 0 },
  { id: 'MK-2031', product: PRODUCTS[3]!, qty: 40, total: 26800, status: 'Delivered', progress: 1, eta: 'Delivered', stage: 3 },
];
