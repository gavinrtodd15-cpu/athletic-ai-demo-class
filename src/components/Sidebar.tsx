"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/program-builder", label: "Program Builder" },
  { href: "/client-health", label: "Client Health" },
];

/** Compact top bar for small screens, where the sidebar is hidden. */
export function MobileNav() {
  const pathname = usePathname();
  const items = [...NAV, { href: "/demo", label: "Demo Mode" }];
  return (
    <div className="bg-ink px-4 pb-3 pt-4 text-white md:hidden">
      <div className="font-display text-2xl font-black uppercase leading-none">
        Athletic<span className="text-volt">AI</span>
      </div>
      <nav className="-mx-1 mt-3 flex gap-1 overflow-x-auto">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`shrink-0 rounded-md px-3 py-1.5 text-sm font-medium ${
              pathname === item.href ? "bg-volt text-ink" : "text-white/70"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="hidden md:flex w-64 shrink-0 flex-col bg-ink text-white px-6 py-8">
      <div>
        <div className="font-display text-3xl font-black leading-none tracking-wide uppercase">
          Athletic<span className="text-volt">AI</span>
        </div>
        <div className="mt-2 text-sm text-white/50">Coach Mike&apos;s studio</div>
      </div>

      <nav className="mt-12 flex flex-col gap-1">
        {NAV.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-md px-3 py-2.5 text-[0.95rem] font-medium transition-colors ${
                active
                  ? "bg-volt text-ink"
                  : "text-white/70 hover:bg-white/10 hover:text-white"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <Link
        href="/demo"
        className={`mt-8 rounded-md border-2 px-3 py-2.5 text-center font-semibold transition-colors ${
          pathname === "/demo"
            ? "border-volt bg-volt text-ink"
            : "border-volt text-volt hover:bg-volt hover:text-ink"
        }`}
      >
        Demo Mode
      </Link>

      <div className="mt-auto border-t border-white/10 pt-6 text-xs leading-relaxed text-white/40">
        Demo with sample data. Client texts are simulated.
      </div>
    </aside>
  );
}
