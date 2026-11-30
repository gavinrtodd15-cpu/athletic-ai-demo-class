import type { Metadata } from "next";
import { Big_Shoulders, Instrument_Sans } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/lib/store";
import { MobileNav, Sidebar } from "@/components/Sidebar";
import { PageTransition } from "@/components/PageTransition";

const heading = Big_Shoulders({
  variable: "--font-heading",
  subsets: ["latin"],
  weight: ["600", "700", "800", "900"],
});

const body = Instrument_Sans({
  variable: "--font-body",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Athletic AI",
  description: "Client dashboard demo for Coach Mike",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${heading.variable} ${body.variable} antialiased`}>
        <StoreProvider>
          <MobileNav />
          <div className="flex min-h-screen">
            <Sidebar />
            <main className="flex-1 min-w-0 px-4 py-8 md:px-6 lg:px-12 lg:py-10">
              <PageTransition>{children}</PageTransition>
            </main>
          </div>
        </StoreProvider>
      </body>
    </html>
  );
}
