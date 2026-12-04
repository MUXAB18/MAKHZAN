'use client';

import { Icon } from '@makhzan/ui';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { NavItem, TopNavItem } from '@/config/navigation';

const isActive = (pathname: string, href: string) =>
  href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

/** Pill in the centre of the top bar; the current area is filled forest green. */
export function TopLink({ item }: { item: TopNavItem }) {
  const pathname = usePathname();
  const active = [item.href, ...(item.also ?? [])].some((h) => isActive(pathname, h));
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={`whitespace-nowrap rounded-full px-3 py-2.5 text-sm xl:px-5 font-medium transition-colors ${
        active ? 'bg-forest-900 text-white' : 'text-slate-600 hover:bg-[#eef0eb] hover:text-forest-900'
      }`}
    >
      {item.label}
    </Link>
  );
}

/** Rail entry: icon always visible; the name fades in as the rail widens on hover (desktop). */
export function RailLink({ item }: { item: NavItem }) {
  const pathname = usePathname();
  const active = isActive(pathname, item.href);
  return (
    <Link
      href={item.href}
      aria-label={item.label}
      aria-current={active ? 'page' : undefined}
      className={`flex h-11 w-11 shrink-0 items-center justify-center gap-3 rounded-full transition-colors lg:w-full lg:justify-start lg:pl-3 lg:pr-5 ${
        active ? 'bg-forest-900 text-white' : 'text-slate-500 hover:bg-[#eef0eb] hover:text-forest-900'
      }`}
    >
      <Icon name={item.icon} size={19} className="shrink-0" />
      <RailLabel>{item.label}</RailLabel>
    </Link>
  );
}

/** Hidden on small screens; on desktop it is clipped by the narrow rail and revealed as it widens. */
export function RailLabel({ children }: { children: string }) {
  return (
    <span className="hidden whitespace-nowrap text-sm font-medium opacity-0 transition-opacity duration-200 lg:inline lg:group-hover/rail:opacity-100 lg:group-focus-within/rail:opacity-100 lg:group-hover/rail:delay-100">
      {children}
    </span>
  );
}
