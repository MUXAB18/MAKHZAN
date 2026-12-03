import { Icon } from '@makhzan/ui';
import { ApiStatusPill } from '@/components/dashboard/ApiStatusPill';
import { logoutAction } from '@/actions/auth';
import { requireUser } from '@/lib/auth';
import { initials } from '@/lib/format';

export async function Topbar() {
  const user = await requireUser();

  return (
    <header className="flex items-center gap-4 rounded-3xl bg-white px-4 py-3 shadow-sm">
      <form action="/users" className="flex-1">
        <label className="flex h-11 w-full max-w-md items-center gap-2 rounded-full bg-canvas px-4 text-slate-400 focus-within:ring-2 focus-within:ring-brand-500/40">
          <Icon name="search" size={16} />
          <input
            type="search"
            name="search"
            placeholder="Search users by name or email"
            aria-label="Search users"
            className="min-w-0 flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
          />
        </label>
      </form>

      <div className="ml-auto flex items-center gap-3">
        <ApiStatusPill />
        {/* The sidebar (with its Logout) is hidden below lg; keep sign-out reachable on small screens. */}
        <form action={logoutAction} className="lg:hidden">
          <button
            type="submit"
            className="rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-600"
          >
            Logout
          </button>
        </form>
        <div className="flex items-center gap-3 pl-1">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-forest-900 text-sm font-semibold text-white">
            {initials(user.fullName)}
          </span>
          <div className="hidden leading-tight md:block">
            <p className="text-sm font-semibold text-slate-900">{user.fullName}</p>
            <p className="text-xs text-slate-400">{user.roles.join(', ') || 'No role'}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
