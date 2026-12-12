import type { User } from "@/lib/auth/server";

/** People who can read the goat's inbox: emails listed in ADMIN_EMAILS, comma-separated. */
export function isAdmin(user: User | null): boolean {
  if (!user) return false;
  const admins = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  return admins.includes(user.email.toLowerCase());
}
