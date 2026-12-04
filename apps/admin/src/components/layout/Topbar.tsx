import Image from 'next/image';
import Link from 'next/link';
import { Icon } from '@makhzan/ui';
import { ApiStatusPill } from '@/components/dashboard/ApiStatusPill';
import { topNavigation } from '@/config/navigation';
import { requireUser } from '@/lib/auth';
import { initials } from '@/lib/format';
import { TopLink } from './NavLink';

const pill = 'rounded-full bg-white shadow-sm';
const round =
  'grid h-10 w-10 place-items-center rounded-full text-slate-600 transition-colors hover:bg-[#eef0eb]';

/** Logo pill, centre navigation pill, and a utility/user pill, like a floating app header. */
export async function Topbar() {
  const user = await requireUser();

  return (
    <header className="flex flex-wrap items-center gap-3 lg:flex-nowrap">
      <Link href="/" className={`${pill} flex shrink-0 items-center gap-2 py-1.5 pl-2 pr-2 xl:pr-5`} aria-label="Makhzan home">
        <Image
          src="/admin/logo.webp"
          alt=""
          width={64}
          height={64}
          priority
          unoptimized
          className="h-9 w-9 object-contain mix-blend-multiply brightness-[1.06]"
        />
        <span className="hidden text-lg font-semibold tracking-tight text-forest-900 xl:inline">Makhzan</span>
      </Link>

      <nav
        aria-label="Admin areas"
        className={`${pill} order-last flex w-full gap-1 overflow-x-auto p-1.5 lg:order-none lg:mx-auto lg:w-auto lg:min-w-0 lg:shrink lg:overflow-visible`}
      >
        {topNavigation.map((item) => (
          <TopLink key={item.href} item={item} />
        ))}
      </nav>

      <div className={`${pill} ml-auto flex shrink-0 items-center gap-1 p-1.5 lg:ml-0`}>
        <ApiStatusPill />
        <Link href="/documents?status=PENDING" aria-label="Documents to review" className={round}>
          <Icon name="bell" size={18} />
        </Link>
        <span className="mx-1 flex items-center gap-2 rounded-full bg-[#f3f5f1] py-1 pl-1 pr-1 xl:pr-4">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-forest-900 text-xs font-semibold text-white">
            {initials(user.fullName)}
          </span>
          <span className="hidden leading-tight xl:block">
            <span className="block text-sm font-semibold text-slate-900">{user.fullName}</span>
            <span className="hidden max-w-36 truncate text-[11px] text-slate-500 2xl:block">{user.email}</span>
          </span>
        </span>
      </div>
    </header>
  );
}
