import type { ReactNode } from 'react';

/** Remounts on every navigation, so each page fades in instead of only the first one. */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
