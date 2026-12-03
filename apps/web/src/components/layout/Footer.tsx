import Link from 'next/link';
import { siteConfig } from '@/config/site';

export function Footer() {
  return (
    <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-8 text-sm text-slate-500">
      <span>
        © {new Date().getFullYear()} {siteConfig.name}
      </span>
      <nav aria-label="Footer" className="flex gap-4">
        {siteConfig.nav.map((item) => (
          <Link key={item.href} href={item.href} className="hover:text-forest-800">
            {item.label}
          </Link>
        ))}
      </nav>
    </footer>
  );
}
