import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetForm } from "@/components/ResetForms";

export const metadata: Metadata = { title: "Set a new password · Climbing Secret Santa" };

export default function ResetPage() {
  return (
    <div className="mx-auto max-w-sm">
      <Suspense>
        <ResetForm />
      </Suspense>
    </div>
  );
}
