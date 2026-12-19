"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth, emailOtp } from "@/lib/auth/server";
import { instagramTaken, saveProfile } from "@/lib/db";
import { normalizeInstagram } from "@/lib/draw";
import { safeNext } from "@/lib/paths";

/** `values` holds what was typed, so the form can show it again after an error. */
export type AuthFormState = { error: string; values?: Record<string, string> } | { notice: string } | null;

/**
 * While someone is confirming their email, the address waits in a short-lived
 * cookie only the server can read, so it never appears in a URL.
 */
const PENDING_EMAIL_COOKIE = "pending-verification-email";
const PENDING_MINUTES = 30;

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
  if (error) return { error: error.message || "Couldn't sign in. Check your email and password.", values: { email } };
  redirect(next);
}

export async function signUpAction(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const name = field(formData, "name");
  const email = field(formData, "email");
  const rawInstagram = field(formData, "instagram");
  // Everything but the password goes back into the form after an error.
  const fail = (error: string): AuthFormState => ({ error, values: { name, email, instagram: rawInstagram } });

  if (!name) return fail("Enter your name.");
  const instagram = normalizeInstagram(rawInstagram);
  if (!instagram) return fail("Enter your Instagram handle, e.g. @boulder.bea.");
  if (await instagramTaken(instagram)) return fail(`@${instagram} is already linked to another account.`);
  const next = safeNext(formData.get("next"));

  const { data, error } = await auth.signUp.email({
    name,
    email,
    password: String(formData.get("password") ?? ""),
  });
  if (error) return fail(error.message || "Couldn't create the account.");

  // If this fails (say the handle was taken a moment ago), the app asks for
  // the handle again on the profile page after the first sign-in.
  const userId = (data as { user?: { id?: string } } | null)?.user?.id;
  if (userId) await saveProfile({ userId, name, instagram, wishlist: "", styles: [], level: "", hasAlready: "", about: "" });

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

const RESET_EMAIL_COOKIE = "pending-reset-email";

/**
 * "Forgot password?": emails a code for resetting the password. The page
 * says the same thing whether or not the address has an account, so it
 * can't be used to find out who is signed up.
 */
export async function requestResetAction(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = field(formData, "email").toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter the email you signed up with.", values: { email } };
  const next = safeNext(formData.get("next"));

  const { error } = await emailOtp.sendVerificationOtp({ email, type: "forget-password" });
  if (error && /too many|rate/i.test(error.message ?? "")) {
    return { error: "Too many codes requested. Wait a few minutes and try again.", values: { email } };
  }
  (await cookies()).set(RESET_EMAIL_COOKIE, email, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/auth",
    maxAge: PENDING_MINUTES * 60,
  });
  redirect(`/auth/reset${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`);
}

/** Sets the new password with the emailed code, then signs the visitor in. */
export async function resetPasswordAction(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const jar = await cookies();
  const email = jar.get(RESET_EMAIL_COOKIE)?.value;
  if (!email) return { error: "This reset has expired. Ask for a new code." };

  const otp = field(formData, "code").replace(/\s/g, "");
  const password = String(formData.get("password") ?? "");
  if (!otp) return { error: "Enter the code from the email." };
  if (password.length < 8) return { error: "Use at least 8 characters for the new password." };

  const { error } = await emailOtp.resetPassword({ email, otp, password });
  if (error) {
    return /expired/i.test(error.message ?? "")
      ? { error: "That code has expired. Ask for a new one below." }
      : { error: "That code isn't right. Check it, or ask for a new one below." };
  }

  jar.delete({ name: RESET_EMAIL_COOKIE, path: "/auth" });
  const next = safeNext(formData.get("next"));
  const signIn = await auth.signIn.email({ email, password });
  if (signIn.error && needsVerification(signIn.error)) await startVerification(email, next, true);
  if (signIn.error) redirect(`/auth/sign-in?reset=1${next !== "/" ? `&next=${encodeURIComponent(next)}` : ""}`);
  redirect(next);
}

/** Emails another reset code to the address waiting in the reset cookie. */
export async function resendResetCodeAction(): Promise<AuthFormState> {
  const email = (await cookies()).get(RESET_EMAIL_COOKIE)?.value;
  if (!email) return { error: "This reset has expired. Ask for a new code." };
  const { error } = await emailOtp.sendVerificationOtp({ email, type: "forget-password" });
  if (error && /too many|rate/i.test(error.message ?? "")) return { error: "Too many codes requested. Wait a few minutes and try again." };
  return { notice: "If that email has an account, a new code is on its way." };
}

export async function signOutAction(): Promise<void> {
  await auth.signOut();
  redirect("/");
}
