import type { Metadata } from "next";
import { Suspense } from "react";
import { ForgotForm } from "@/components/ResetForms";

export const metadata: Metadata = { title: "Forgot password · Climbing Secret Santa" };

export default function ForgotPage() {
  return (
    <div className="mx-auto max-w-sm">
      <Suspense>
        <ForgotForm />
      </Suspense>
    </div>
  );
}
