import type { ReactNode } from 'react';

export function Section({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="mx-auto max-w-6xl px-6 py-12 sm:py-16">
      {eyebrow ? (
        <p className="text-sm font-semibold uppercase tracking-wider text-leaf-500">{eyebrow}</p>
      ) : null}
      <h2 className="mt-2 max-w-3xl text-2xl font-semibold tracking-tight text-forest-950 sm:text-4xl">
        {title}
      </h2>
      <div className="mt-6">{children}</div>
    </section>
  );
}

export function FeatureGrid({ items }: { items: { title: string; text: string }[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <li key={item.title} className="rounded-3xl bg-white p-6 shadow-sm">
          <h3 className="font-semibold text-forest-900">{item.title}</h3>
          <p className="mt-2 text-sm leading-6 text-slate-600">{item.text}</p>
        </li>
      ))}
    </ul>
  );
}
