import type { IconName } from '@makhzan/ui';

export interface NavItem {
  label: string;
  href: string;
  icon: IconName;
}

/** Top pill: the six areas an admin moves between. `also` lists paths that keep the pill lit. */
export interface TopNavItem {
  label: string;
  href: string;
  also?: string[];
}

export const topNavigation: TopNavItem[] = [
  { label: 'Overview', href: '/' },
  { label: 'Users', href: '/users' },
  { label: 'Businesses', href: '/businesses', also: ['/verification', '/documents'] },
  { label: 'Marketplace', href: '/orders', also: ['/products', '/quotations'] },
  { label: 'Announce', href: '/announcements' },
  { label: 'Audit', href: '/audit' },
];

/** Left icon rail: every screen, one tap away. */
export const mainNavigation: NavItem[] = [
  { label: 'Dashboard', href: '/', icon: 'dashboard' },
  { label: 'Users', href: '/users', icon: 'users' },
  { label: 'Businesses', href: '/businesses', icon: 'building' },
  { label: 'Verification', href: '/verification', icon: 'check' },
  { label: 'Documents', href: '/documents', icon: 'file' },
  { label: 'Products', href: '/products', icon: 'inventory' },
  { label: 'Quotations', href: '/quotations', icon: 'analytics' },
  { label: 'Orders', href: '/orders', icon: 'truck' },
];

export const otherNavigation: NavItem[] = [
  { label: 'Announcements', href: '/announcements', icon: 'mail' },
  { label: 'Audit log', href: '/audit', icon: 'activity' },
];

export const navigation: NavItem[] = [...mainNavigation, ...otherNavigation];
