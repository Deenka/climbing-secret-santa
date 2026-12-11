import Link from "next/link";
import { signOutAction } from "@/app/auth/actions";
import { getUser } from "@/lib/auth/server";

const link = "rounded-md px-3 py-1.5 text-dim hover:bg-fill hover:text-ink";

/** Header items: profile and sign-out for a signed-in user, or a sign-in link. */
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
      <Link href="/profile" className={`${link} max-w-40 truncate`}>
        {user.name}
      </Link>
      <button type="submit" className={link}>
        Sign out
      </button>
    </form>
  );
}
