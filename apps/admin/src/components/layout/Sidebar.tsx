import { Icon } from '@makhzan/ui';
import { logoutAction } from '@/actions/auth';
import { mainNavigation, otherNavigation } from '@/config/navigation';
import { RailLabel, RailLink } from './NavLink';

/**
 * Icon rail. On desktop it is a 56px pill that smoothly widens over the page on hover (or keyboard
 * focus) to reveal every name; it overlays the content, so nothing underneath moves.
 */
export function Sidebar() {
  return (
    <aside className="lg:sticky lg:top-6 lg:z-30 lg:w-14 lg:shrink-0 lg:self-start">
      <nav
        aria-label="Admin sections"
        className="group/rail flex gap-1.5 overflow-x-auto rounded-[1.75rem] bg-white p-1.5 shadow-sm lg:w-14 lg:flex-col lg:overflow-hidden lg:py-3 lg:transition-[width,box-shadow] lg:duration-300 lg:ease-out lg:hover:w-56 lg:hover:shadow-2xl lg:focus-within:w-56 lg:focus-within:shadow-2xl"
      >
        {mainNavigation.map((item) => (
          <RailLink key={item.href} item={item} />
        ))}
        <span className="mx-1 w-px self-stretch bg-slate-200 lg:mx-2 lg:my-1 lg:h-px lg:w-auto" />
        {otherNavigation.map((item) => (
          <RailLink key={item.href} item={item} />
        ))}
        <form action={logoutAction} className="lg:mt-3">
          <button
            type="submit"
            aria-label="Log out"
            className="flex h-11 w-11 shrink-0 items-center justify-center gap-3 rounded-full text-slate-500 transition-colors hover:bg-danger-50 hover:text-danger-700 lg:w-full lg:justify-start lg:pl-3 lg:pr-5"
          >
            <Icon name="logout" size={19} className="shrink-0" />
            <RailLabel>Log out</RailLabel>
          </button>
        </form>
      </nav>
    </aside>
  );
}
