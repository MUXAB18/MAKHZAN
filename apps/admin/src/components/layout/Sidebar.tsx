import { Icon } from '@makhzan/ui';
import Image from 'next/image';
import { logoutAction } from '@/actions/auth';
import { navigation } from '@/config/navigation';
import { NavLink } from './NavLink';

const sectionLabel = 'px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400';

export function Sidebar() {
  return (
    <aside className="hidden w-64 shrink-0 flex-col rounded-3xl bg-white p-4 shadow-sm lg:flex">
      <div className="px-2 pb-4 pt-1">
        <Image
          src="/logo.webp"
          alt="Makhzan"
          width={160}
          height={160}
          priority
          className="mx-auto h-28 w-28 object-contain mix-blend-multiply brightness-[1.06]"
        />
      </div>

      <nav aria-label="Admin" className="flex flex-1 flex-col gap-6 pl-4 pr-1">
        <div>
          <p className={sectionLabel}>Menu</p>
          <div className="flex flex-col gap-1">
            {navigation.map((item) => (
              <NavLink key={item.href} item={item} />
            ))}
          </div>
        </div>
        <div>
          <p className={sectionLabel}>General</p>
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-500 transition-colors hover:bg-brand-50 hover:text-forest-900"
            >
              <Icon name="logout" /> Logout
            </button>
          </form>
        </div>
      </nav>

      <div className="relative mt-6 overflow-hidden rounded-2xl bg-gradient-to-br from-forest-950 via-forest-900 to-forest-700 p-4 text-white">
        <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-leaf-400/20" />
        <div className="pointer-events-none absolute -bottom-10 right-4 h-24 w-24 rounded-full bg-gold-400/20" />
        <p className="relative text-sm font-semibold leading-snug">Makhzan admin</p>
        <p className="relative mt-1 text-[11px] text-white/70">
          Every user, business and document in one place.
        </p>
      </div>
    </aside>
  );
}
