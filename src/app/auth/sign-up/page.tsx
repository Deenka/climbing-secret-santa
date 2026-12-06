import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";

export const metadata: Metadata = { title: "Create an account · Climbing Secret Santa" };

export default function SignUpPage() {
  return (
    <div className="mx-auto max-w-sm">
      <Suspense>
        <AuthForm mode="sign-up" />
      </Suspense>
    </div>
  );
}
