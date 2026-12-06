import Link from "next/link";
import { signOutAction } from "@/app/auth/actions";
import { getUser } from "@/lib/auth/server";

const link = "rounded-md px-3 py-1.5 hover:bg-white/15";

/** Header item: the signed-in user's name and a sign-out button, or a sign-in link. */
export async function UserMenu() {
  const user = await getUser();

  if (!user) {
    return (
      <Link href="/auth/sign-in" className={link}>
        Sign in
      </Link>
    );
  }

  return (
    <form action={signOutAction} className="flex items-center gap-1">
      <span className="hidden max-w-40 truncate px-2 text-white/80 sm:inline">{user.name}</span>
      <button type="submit" className={link}>
        Sign out
      </button>
    </form>
  );
}
