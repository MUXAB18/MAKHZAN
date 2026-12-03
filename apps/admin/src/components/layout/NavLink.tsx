'use client';

import { Icon } from '@makhzan/ui';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { NavItem } from '@/config/navigation';

export function NavLink({ item }: { item: NavItem }) {
  const pathname = usePathname();
  const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);

  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
        active
          ? 'font-semibold text-forest-900'
          : 'text-slate-500 hover:bg-brand-50 hover:text-forest-900'
      }`}
    >
      {active ? (
        <span className="absolute -left-4 top-1/2 h-7 w-1 -translate-y-1/2 rounded-r-full bg-forest-800" />
      ) : null}
      <Icon name={item.icon} className={active ? 'text-forest-800' : undefined} />
      {item.label}
    </Link>
  );
}
