import Image from 'next/image';
import Link from 'next/link';

/** The Makhzan logo. The artwork has a cream background, which `mix-blend-multiply` removes on white. */
export function BrandMark({ size = 96, href = '/login' }: { size?: number; href?: string }) {
  return (
    <Link href={href} aria-label="Makhzan home">
      <Image
        src="/admin/logo.webp"
        alt="Makhzan"
        width={size}
        height={size}
        priority
        unoptimized
        style={{ width: size, height: size }}
        className="object-contain mix-blend-multiply brightness-[1.06]"
      />
    </Link>
  );
}
