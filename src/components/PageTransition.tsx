"use client";

import { usePathname } from "next/navigation";

/** Re-mounts on each route change so the page fades and slides in. */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return (
    <div key={path} className="page-enter">
      {children}
    </div>
  );
}
