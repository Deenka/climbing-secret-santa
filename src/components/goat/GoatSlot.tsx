import { Goat } from "@/components/goat/Goat";
import { getUser } from "@/lib/auth/server";

/** The goat, greeting the signed-in climber by first name. */
export async function GoatSlot() {
  const user = await getUser();
  const first = user?.name && !user.name.includes("@") ? user.name.trim().split(/\s+/)[0] : undefined;
  const me = user ? { name: user.name?.includes("@") ? "" : (user.name ?? ""), email: user.email ?? "" } : undefined;
  return <Goat name={first} me={me} />;
}
