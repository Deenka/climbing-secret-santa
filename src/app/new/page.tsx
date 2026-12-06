import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CreateExchangeForm } from "@/components/CreateExchangeForm";
import { getUser } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Start a Secret Santa" };

export default function NewExchangePage() {
  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-2xl font-semibold tracking-tight">Start a Secret Santa</h1>
      <p className="mt-1 text-dim">You&apos;ll get an invite link to share. Organizing doesn&apos;t sign you up: join it too if you want a present.</p>
      <div className="mt-6">
        <Suspense fallback={<div className="h-72 animate-pulse rounded-xl bg-fill/60" />}>
          <SignedInForm />
        </Suspense>
      </div>
    </div>
  );
}

async function SignedInForm() {
  if (!(await getUser())) redirect("/auth/sign-in?next=/new");
  return <CreateExchangeForm />;
}
