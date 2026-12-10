"use client";

import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { StoreProvider, useStore } from "@/lib/store";
import { MobileNav, Sidebar } from "./Sidebar";
import { PageTransition } from "./PageTransition";
import { SetNewPassword, Welcome } from "./Welcome";

function Banners() {
  const { user, leaveDemo } = useAuth();
  const { mode, saveError } = useStore();
  return (
    <>
      {saveError && (
        <div className="mb-6 border-l-4 border-risk bg-risk-soft px-4 py-3 text-sm font-semibold text-risk">
          {saveError}
        </div>
      )}
      {mode === "demo" && !user && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 bg-ink px-4 py-3 text-sm text-white">
          <span>You&apos;re looking at a sample studio. Nothing here is real.</span>
          <button
            onClick={leaveDemo}
            className="slant bg-volt py-1.5 font-bold uppercase tracking-wide text-white"
          >
            Create your free account
          </button>
        </div>
      )}
    </>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { loaded, user, demoVisitor, recovering } = useAuth();
  const pathname = usePathname();

  if (!loaded) return null;
  if (recovering && user) return <SetNewPassword />;
  // The tradeshow demo stays open to everyone at /demo.
  if (!user && !demoVisitor && !pathname.startsWith("/demo")) return <Welcome />;

  return (
    <StoreProvider>
      <MobileNav />
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="flex-1 min-w-0 px-4 py-8 md:px-6 lg:px-12 lg:py-10">
          <Banners />
          <PageTransition>{children}</PageTransition>
        </main>
      </div>
    </StoreProvider>
  );
}
