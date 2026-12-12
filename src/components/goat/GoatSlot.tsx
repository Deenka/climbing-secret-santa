import { Goat } from "@/components/goat/Goat";
import { getUser } from "@/lib/auth/server";

/** The goat, greeting the signed-in climber by first name. */
export async function GoatSlot() {
  const user = await getUser();
  const first = user?.name && !user.name.includes("@") ? user.name.trim().split(/\s+/)[0] : undefined;
  return <Goat name={first} signedIn={!!user} />;
}
