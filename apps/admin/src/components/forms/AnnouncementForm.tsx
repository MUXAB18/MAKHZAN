'use client';

import { Button } from '@makhzan/ui';
import { useActionState } from 'react';
import { announceAction } from '@/actions/admin';

const field =
  'w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30';

export function AnnouncementForm() {
  const [state, action, pending] = useActionState(announceAction, null);
  const err = (k: string) => (state && !state.ok ? state.fieldErrors?.[k] : undefined);

  return (
    <form action={action} className="flex max-w-xl flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
        Audience
        <select name="audience" defaultValue="ALL" className={`${field} h-11 rounded-full`}>
          <option value="ALL">Everyone</option>
          <option value="BUYERS">Buyers</option>
          <option value="SUPPLIERS">Suppliers</option>
          <option value="STAFF">Staff</option>
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
        Title
        <input name="title" required minLength={3} maxLength={120} className={`${field} h-11 rounded-full`} />
        {err('title') ? <span className="text-xs text-danger-700">{err('title')}</span> : null}
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
        Message
        <textarea name="body" required minLength={3} maxLength={1000} rows={5} className={field} />
        {err('body') ? <span className="text-xs text-danger-700">{err('body')}</span> : null}
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
        Opens (optional)
        <input name="href" maxLength={200} placeholder="/orders" className={`${field} h-11 rounded-full`} />
      </label>
      <div className="flex items-center gap-4">
        <Button type="submit" loading={pending}>
          Send announcement
        </Button>
        {state?.ok ? (
          <span role="status" className="text-sm font-medium text-success-700">
            {state.message}
          </span>
        ) : null}
        {state && !state.ok ? (
          <span role="alert" className="text-sm text-danger-700">
            {state.error}
          </span>
        ) : null}
      </div>
    </form>
  );
}
