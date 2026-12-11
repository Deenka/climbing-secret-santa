import type { Metadata, Viewport } from "next";
import { Geist, Mountains_of_Christmas } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { Garland } from "@/components/Garland";
import { UserMenu } from "@/components/UserMenu";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const festive = Mountains_of_Christmas({ variable: "--font-festive", subsets: ["latin"], weight: ["400", "700"] });

export const metadata: Metadata = {
  title: "Climbing Secret Santa",
  description: "Secret Santa for your climbing crew: pick the days you climb, join, and get matched at random.",
};

export const viewport: Viewport = { themeColor: "#050d24" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${festive.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <header>
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 px-4 pt-3">
            <Link href="/" className="font-festive flex items-center gap-2 text-2xl font-bold tracking-tight text-gift-ink">
              <span aria-hidden>🎄</span>
              Climbing Secret Santa
            </Link>
            <nav className="flex items-center text-sm font-medium">
              <Suspense fallback={null}>
                <UserMenu />
              </Suspense>
            </nav>
          </div>
          <Garland />
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:py-8">{children}</main>
        <footer className="mx-auto w-full max-w-5xl px-4 py-6 text-center text-xs text-muted">
          ❄️ Names are drawn at random for each day. Nobody, not even the organizer, can see who drew whom.
        </footer>
      </body>
    </html>
  );
}
