import Image from 'next/image';
import Link from 'next/link';
import { siteConfig } from '@/config/site';

export function Header() {
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
      <Link href="/" aria-label="Makhzan home">
        <Image
          src="/logo.webp"
          alt="Makhzan"
          width={96}
          height={96}
          priority
          className="h-14 w-14 object-contain mix-blend-multiply brightness-[1.06]"
        />
      </Link>
      <nav aria-label="Main" className="flex items-center gap-1 text-sm sm:gap-3">
        {siteConfig.nav.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="whitespace-nowrap rounded-full px-2 py-2 text-[13px] font-medium text-forest-900 hover:bg-white sm:px-4 sm:text-sm"
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
