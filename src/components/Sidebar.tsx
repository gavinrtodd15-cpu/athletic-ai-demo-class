"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./Logo";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/program-builder", label: "Program Builder" },
  { href: "/client-health", label: "Client Health" },
  { href: "/live", label: "Live Demo" },
];

/** Compact top bar for small screens, where the sidebar is hidden. */
export function MobileNav() {
  const pathname = usePathname();
  const items = [...NAV, { href: "/demo", label: "Demo Mode" }];
  return (
    <div className="bg-ink px-4 pb-3 pt-4 text-white md:hidden">
      <Logo size="sm" />
      <nav className="-mx-1 mt-3 flex gap-1 overflow-x-auto">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`shrink-0 rounded-md px-3 py-1.5 text-sm font-medium ${
              pathname === item.href ? "bg-volt text-white" : "text-white/70"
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
        <Logo />
        <div className="mt-3 whitespace-nowrap text-[0.64rem] font-semibold uppercase tracking-[0.12em] text-white/60">
          AI agents for every coach
        </div>
        <div className="mt-1 text-sm text-white/45">Coach Mike&apos;s studio</div>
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
                  ? "bg-volt text-white"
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
        className={`font-display mt-8 border-2 px-3 py-2.5 text-center text-lg font-black uppercase tracking-wider transition-colors ${
          pathname === "/demo"
            ? "border-volt bg-volt text-white"
            : "border-volt text-volt hover:bg-volt hover:text-white"
        }`}
      >
        Demo Mode
      </Link>

      <div className="mt-auto border-t border-white/10 pt-6 text-xs leading-relaxed text-white/40">
        Sample data. Only the Live Demo sends a real text.
      </div>
    </aside>
  );
}
