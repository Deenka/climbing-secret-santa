import type { Metadata } from "next";
import { Suspense } from "react";
import { VerifyForm } from "@/components/VerifyForm";

export const metadata: Metadata = { title: "Verify your email · Climbing Secret Santa" };

export default function VerifyPage() {
  return (
    <div className="mx-auto max-w-sm">
      <Suspense>
        <VerifyForm />
      </Suspense>
    </div>
  );
}
