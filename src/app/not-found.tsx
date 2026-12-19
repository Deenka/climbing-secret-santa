import Link from "next/link";
import { card, primaryButton, secondaryButton } from "@/components/ui";

/** Any page that doesn't exist, in the app's own look. */
export default function NotFound() {
  return (
    <div className={`${card} mx-auto max-w-md text-center`}>
      <p className="text-5xl" aria-hidden>
        🐐❄️
      </p>
      <h1 className="font-festive mt-2 text-4xl font-bold text-gift-ink">Off route!</h1>
      <p className="mt-2 text-dim">
        This page doesn&apos;t exist. If someone sent you an invite link, check it&apos;s complete, or ask them for a new one.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <Link href="/" className={primaryButton}>
          Go to the home page
        </Link>
        <Link href="/my" className={secondaryButton}>
          My Santas
        </Link>
      </div>
    </div>
  );
}
