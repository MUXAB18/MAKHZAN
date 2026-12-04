import type { ReactNode } from 'react';

/** A template (not a layout) re-mounts on every navigation, so each page eases in. */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="anim-fade">{children}</div>;
}
