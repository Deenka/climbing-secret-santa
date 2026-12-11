import type { Metadata } from "next";
import { Suspense } from "react";
import { CreateExchangeForm } from "@/components/CreateExchangeForm";
import { requireProfile } from "@/lib/profile";

export const metadata: Metadata = { title: "Start a Secret Santa" };

export default function NewExchangePage() {
  return (
    <div className="mx-auto max-w-md">
      <h1 className="font-festive text-4xl font-bold text-gift-ink">Start a Secret Santa</h1>
      <p className="mt-1 text-dim">
        Next you&apos;ll pick the climbing days on a calendar and get an invite link to share.
      </p>
      <div className="mt-6">
        <Suspense fallback={<div className="h-60 animate-pulse rounded-2xl bg-fill/40" />}>
          <SignedInForm />
        </Suspense>
      </div>
    </div>
  );
}

async function SignedInForm() {
  await requireProfile("/new");
  return <CreateExchangeForm />;
}
