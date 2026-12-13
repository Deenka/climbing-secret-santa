import { createNeonAuth } from "@neon/auth/next/server";
import { connection } from "next/server";

/** Neon Auth, server side. Email + password, confirmed with an emailed code. */
export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: {
    secret: process.env.NEON_AUTH_COOKIE_SECRET!,
  },
});

type AuthResult = { error: { code?: string; message?: string } | null };

/**
 * Neon Auth's email-code endpoints. They exist on `auth` at runtime, but the
 * package's types don't describe them, so their shape is spelled out here.
 */
export const emailOtp = auth.emailOtp as {
  sendVerificationOtp(input: { email: string; type: "email-verification" | "forget-password" }): Promise<AuthResult>;
  verifyEmail(input: { email: string; otp: string }): Promise<AuthResult>;
  resetPassword(input: { email: string; otp: string; password: string }): Promise<AuthResult>;
};

export interface User {
  id: string;
  name: string;
  email: string;
}

/** The signed-in user, or null. Reads the session cookie, so call it per request. */
export async function getUser(): Promise<User | null> {
  // Wait for a real request: there is no session while a page is prerendered.
  await connection();
  const { data: session } = await auth.getSession();
  if (!session?.user) return null;
  const { id, name, email } = session.user;
  return { id, name: name || email, email };
}
