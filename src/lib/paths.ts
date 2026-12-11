/** Only allow returning to a path inside this app, e.g. after signing in. */
export function safeNext(value: unknown): string {
  const path = typeof value === "string" ? value : "";
  return path.startsWith("/") && !path.startsWith("//") && !path.includes("\\") ? path : "/";
}
