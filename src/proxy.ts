import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth/server";

/**
 * Refreshes the Neon Auth session cookie before each page renders.
 *
 * Pages can't set cookies. When a visitor's cached session data had expired,
 * `auth.getSession()` in a page tried to store a fresh copy and the page
 * crashed. Neon Auth's middleware fetches the fresh session here instead,
 * and this hands the refreshed cookies to the page as well as the browser,
 * so the page finds a valid session and has nothing to write.
 *
 * Every page is listed as public: the pages decide for themselves who needs
 * to sign in, and send people back where they were afterwards.
 */
const neonAuth = auth.middleware({
  loginUrl: "/auth/sign-in",
  // "/auth" covers sign-in, sign-up, the email code page and password reset:
  // people on them are not signed in yet, so they must never be bounced.
  publicRoutes: ["/", "/s", "/new", "/my", "/profile", "/auth", "/opengraph-image.png", "/api/cron"],
});

export default async function proxy(request: NextRequest) {
  const response = await neonAuth(request);
  const setCookies = response.headers.getSetCookie();
  if (setCookies.length === 0 || response.headers.has("location")) return response;

  const jar = new Map(request.cookies.getAll().map((cookie) => [cookie.name, cookie.value]));
  for (const header of setCookies) {
    const [pair, ...attributes] = header.split(";");
    const split = pair.indexOf("=");
    if (split < 1) continue;
    const name = pair.slice(0, split).trim();
    const removed = attributes.some((attribute) => /^\s*max-age=0\s*$/i.test(attribute));
    if (removed) jar.delete(name);
    else jar.set(name, pair.slice(split + 1).trim());
  }

  // Next.js reads these two headers to override the request headers the page sees.
  const overridden = (response.headers.get("x-middleware-override-headers") ?? "").split(",").filter(Boolean);
  if (!overridden.includes("cookie")) overridden.push("cookie");
  response.headers.set("x-middleware-override-headers", overridden.join(","));
  response.headers.set(
    "x-middleware-request-cookie",
    [...jar].map(([name, value]) => `${name}=${value}`).join("; "),
  );
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
