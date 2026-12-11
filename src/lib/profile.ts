import { redirect } from "next/navigation";
import { getUser, type User } from "@/lib/auth/server";
import { fetchProfile, type Profile } from "@/lib/db";

/**
 * The signed-in user and their profile. Signed-out visitors go to sign in, and
 * anyone without an Instagram handle yet goes to the profile page first.
 * `here` is the current path, to come back to afterwards.
 */
export async function requireProfile(here: string): Promise<{ user: User; profile: Profile }> {
  const user = await getUser();
  const next = encodeURIComponent(here);
  if (!user) redirect(`/auth/sign-in?next=${next}`);
  const profile = await fetchProfile(user.id);
  if (!profile) redirect(`/profile?next=${next}`);
  return { user, profile };
}
