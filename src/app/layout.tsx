import type { Metadata, Viewport } from "next";
import { Geist, Mountains_of_Christmas } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { Garland } from "@/components/Garland";
import { GoatSlot } from "@/components/goat/GoatSlot";
import { GoatToggle } from "@/components/goat/GoatToggle";
import { COFFEE_URL } from "@/lib/support";
import { UserMenu } from "@/components/UserMenu";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const festive = Mountains_of_Christmas({ variable: "--font-festive", subsets: ["latin"], weight: ["400", "700"] });

const DESCRIPTION = "Secret Santa for your climbing crew: pick the days you climb, join, and get matched at random.";

export const metadata: Metadata = {
  // Link previews need absolute image URLs.
  metadataBase: new URL(process.env.SITE_URL || "https://climbing-secret-santa.ddatadriven.workers.dev"),
  title: "Climbing Secret Santa",
  description: DESCRIPTION,
  openGraph: { type: "website", siteName: "Climbing Secret Santa", title: "Climbing Secret Santa", description: DESCRIPTION },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#000000" };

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
        {/* Bottom padding leaves room for the goat walking along the bottom edge. */}
        <footer className="mx-auto w-full max-w-5xl px-4 pt-6 pb-24 text-center text-xs text-muted">
          ❄️ Names are drawn at random for each day. Nobody, not even the organizer, can see who drew whom.
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <a
              href={COFFEE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-gift-ink hover:underline"
            >
              ☕ Buy the developer a coffee
            </a>
            <GoatToggle />
          </div>
        </footer>
        <Suspense fallback={null}>
          <GoatSlot />
        </Suspense>
      </body>
    </html>
  );
}
