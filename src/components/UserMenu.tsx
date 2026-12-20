import Link from "next/link";
import { signOutAction } from "@/app/auth/actions";
import { isAdmin } from "@/lib/admin";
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
      {isAdmin(user) && (
<>
          <Link href="/admin" className={link} title="Dashboard">
            📊 <span className="hidden sm:inline">Dashboard</span>
          </Link>
          <Link href="/feedback" className={link} title="Goat inbox">
            🐐 <span className="hidden sm:inline">Inbox</span>
          </Link>
        </>
      )}
      <Link href="/my" className={link}>
        🎁 <span className="hidden sm:inline">My Santas</span>
      </Link>
      <Link href="/profile" className={`${link} max-w-40 truncate`}>
        {user.name}
      </Link>
      <button type="submit" className={link}>
        Sign out
      </button>
    </form>
  );
}
