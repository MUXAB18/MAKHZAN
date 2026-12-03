import type { IconName } from '@makhzan/ui';

export interface NavItem {
  label: string;
  href: string;
  icon: IconName;
}

/** Admin sidebar. Each feature adds its own item when it is built. */
export const navigation: NavItem[] = [
  { label: 'Dashboard', href: '/', icon: 'dashboard' },
  { label: 'Users', href: '/users', icon: 'users' },
  { label: 'Businesses', href: '/businesses', icon: 'building' },
  { label: 'Documents', href: '/documents', icon: 'file' },
  { label: 'Audit log', href: '/audit', icon: 'activity' },
];
