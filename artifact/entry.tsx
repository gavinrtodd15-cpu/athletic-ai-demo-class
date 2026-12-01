import { createRoot } from "react-dom/client";
import { StoreProvider } from "@/lib/store";
import { MobileNav, Sidebar } from "@/components/Sidebar";
import DashboardPage from "@/app/page";
import ProgramBuilderPage from "@/app/program-builder/page";
import ClientHealthPage from "@/app/client-health/page";
import DemoPage from "@/app/demo/page";
import LiveDemoPage from "@/app/live/page";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

const PAGES: Record<string, () => React.ReactElement | null> = {
  "/": DashboardPage,
  "/program-builder": ProgramBuilderPage,
  "/client-health": ClientHealthPage,
  "/demo": DemoPage,
  "/live": LiveDemoPage,
};

function Router() {
  const path = usePathname();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [path]);
  const Page = PAGES[path] ?? DashboardPage;
  return (
    <div key={path} className="page-enter">
      <Page />
    </div>
  );
}

function App() {
  return (
    <StoreProvider>
      <MobileNav />
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="app-main min-w-0 flex-1 py-8 lg:py-10">
          <Router />
        </main>
      </div>
    </StoreProvider>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
