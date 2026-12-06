"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth, emailOtp } from "@/lib/auth/server";

export type AuthFormState = { error: string } | { notice: string } | null;

/**
 * While someone is confirming their email, the address waits in a short-lived
 * cookie only the server can read, so it never appears in a URL.
 */
const PENDING_EMAIL_COOKIE = "pending-verification-email";
const PENDING_MINUTES = 30;

/** Only allow returning to a path inside this app after signing in. */
function safeNext(value: FormDataEntryValue | null): string {
  const path = typeof value === "string" ? value : "";
  return path.startsWith("/") && !path.startsWith("//") && !path.includes("\\") ? path : "/";
}

const field = (formData: FormData, name: string) => String(formData.get(name) ?? "").trim();

/** True when Neon Auth refused a sign-in because the email isn't confirmed yet. */
function needsVerification(error: { code?: string; message?: string }): boolean {
  return error.code === "EMAIL_NOT_VERIFIED" || /verif/i.test(error.message ?? "");
}

/**
 * Sends the visitor to the page where they enter their emailed code.
 * `sendCode` emails a fresh one first; if that fails, the page still opens
 * and offers "Send a new code".
 */
async function startVerification(email: string, next: string, sendCode: boolean): Promise<never> {
  if (sendCode) await emailOtp.sendVerificationOtp({ email, type: "email-verification" });
  (await cookies()).set(PENDING_EMAIL_COOKIE, email, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/auth",
    maxAge: PENDING_MINUTES * 60,
  });
  redirect(`/auth/verify?next=${encodeURIComponent(next)}`);
}

export async function signInAction(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = field(formData, "email");
  const next = safeNext(formData.get("next"));

  const { error } = await auth.signIn.email({ email, password: String(formData.get("password") ?? "") });
  // Signing in doesn't email a code by itself, so ask for one.
  if (error && needsVerification(error)) await startVerification(email, next, true);
  if (error) return { error: error.message || "Couldn't sign in. Check your email and password." };
  redirect(next);
}

export async function signUpAction(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const name = field(formData, "name");
  if (!name) return { error: "Enter your name." };
  const email = field(formData, "email");
  const next = safeNext(formData.get("next"));

  const { data, error } = await auth.signUp.email({
    name,
    email,
    password: String(formData.get("password") ?? ""),
  });
  if (error) return { error: error.message || "Couldn't create the account." };

  // With "verify at sign-up" on, Neon Auth has already emailed a code and the
  // new account gets no session token until it is entered.
  if (!data?.token) await startVerification(email, next, false);
  redirect(next);
}

/** Checks the emailed code. Neon Auth signs the visitor in once it is accepted. */
export async function verifyEmailAction(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const jar = await cookies();
  const email = jar.get(PENDING_EMAIL_COOKIE)?.value;
  if (!email) return { error: "This verification has expired. Sign in again to get a new code." };

  const otp = field(formData, "code").replace(/\s/g, "");
  if (!otp) return { error: "Enter the code from the email." };

  const { error } = await emailOtp.verifyEmail({ email, otp });
  if (error) {
    return /expired/i.test(error.message ?? "")
      ? { error: "That code has expired. Send a new one below." }
      : { error: "That code isn't right. Check it, or send a new one below." };
  }

  // Neon Auth signs the visitor in as part of accepting the code.
  jar.delete({ name: PENDING_EMAIL_COOKIE, path: "/auth" });
  redirect(safeNext(formData.get("next")));
}

export async function resendCodeAction(): Promise<AuthFormState> {
  const email = (await cookies()).get(PENDING_EMAIL_COOKIE)?.value;
  if (!email) return { error: "This verification has expired. Sign in again to get a new code." };

  const { error } = await emailOtp.sendVerificationOtp({ email, type: "email-verification" });
  if (error) return { error: error.message || "Couldn't send a new code. Try again in a minute." };
  return { notice: "A new code is on its way." };
}

export async function signOutAction(): Promise<void> {
  await auth.signOut();
  redirect("/");
}
