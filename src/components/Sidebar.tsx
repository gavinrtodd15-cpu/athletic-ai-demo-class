"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { Logo } from "./Logo";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/clients", label: "Clients" },
  { href: "/program-builder", label: "Program Builder" },
  { href: "/my-programs", label: "My Programs" },
  { href: "/client-health", label: "Client Health" },
];

function useStudioLabel() {
  const { user, coachName, studioName } = useAuth();
  const pathname = usePathname();
  if (!user || pathname.startsWith("/demo")) return "Coach Mike's studio (sample)";
  return studioName || `${coachName}'s studio`;
}

/** Compact top bar for small screens, where the sidebar is hidden. */
export function MobileNav() {
  const pathname = usePathname();
  const { user, signOut } = useAuth();
  const items = [...NAV, { href: "/demo", label: "Demo Mode" }];
  return (
    <div className="bg-ink px-4 pb-3 pt-4 text-white md:hidden">
      <div className="flex items-start justify-between">
        <Logo size="sm" />
        {user && (
          <button onClick={signOut} className="text-xs text-white/60 underline">
            Log out
          </button>
        )}
      </div>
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
  const { user, signOut, leaveDemo } = useAuth();
  const studio = useStudioLabel();
  return (
    <aside className="hidden md:flex w-64 shrink-0 flex-col bg-ink text-white px-6 py-8">
      <div>
        <Logo />
        <div className="mt-3 whitespace-nowrap text-[0.64rem] font-semibold uppercase tracking-[0.12em] text-white/60">
          AI agents for every coach
        </div>
        <div className="mt-1 text-sm text-white/45">{studio}</div>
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

      <div className="mt-auto border-t border-white/10 pt-6 text-xs leading-relaxed text-white/50">
        {user ? (
          <>
            <div className="truncate">{user.email}</div>
            <button onClick={signOut} className="mt-2 underline hover:text-white">
              Log out
            </button>
          </>
        ) : (
          <>
            Sample data only.
            <button onClick={leaveDemo} className="mt-2 block underline hover:text-white">
              Sign up or log in
            </button>
          </>
        )}
      </div>
    </aside>
  );
}
