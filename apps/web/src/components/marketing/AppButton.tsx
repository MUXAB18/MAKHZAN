import { siteConfig } from '@/config/site';

type Role = keyof typeof siteConfig.apps;

/** Link to a mobile app's listing, or a "Coming soon" pill until its URL is configured. */
export function AppButton({ role }: { role: Role }) {
  const app = siteConfig.apps[role];
  const base = 'inline-flex items-center rounded-full px-7 py-3 text-sm font-semibold';
  if (!app.url) {
    return (
      <span className={`${base} border border-slate-300 text-slate-500`}>
        {app.name} · Coming soon
      </span>
    );
  }
  return (
    <a
      href={app.url}
      className={`${base} bg-forest-800 text-white transition-colors hover:bg-forest-900`}
    >
      Get {app.name}
    </a>
  );
}
