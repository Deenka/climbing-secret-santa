// Builds the app for Cloudflare Workers without baking secrets into the code.
//
// The OpenNext adapter copies every value in .env / .env.local into the
// worker bundle. Real secrets belong in Cloudflare's encrypted secrets
// (`npx wrangler secret put ...`), so this script moves the local env files
// aside for the build, gives Next placeholder values (it only needs them to
// exist), and always puts the files back.
import { spawnSync } from "node:child_process";
import { existsSync, renameSync } from "node:fs";

const ENV_FILES = [".env", ".env.local", ".env.production", ".env.production.local"];
const moved = [];

try {
  for (const file of ENV_FILES) {
    if (existsSync(file)) {
      renameSync(file, `${file}.cf-build-aside`);
      moved.push(file);
    }
  }

  const result = spawnSync("npx", ["opennextjs-cloudflare", "build"], {
    stdio: "inherit",
    env: {
      ...process.env,
      DATABASE_URL: "postgresql://placeholder:placeholder@placeholder.invalid/placeholder",
      NEON_AUTH_BASE_URL: "https://placeholder.invalid/auth",
      NEON_AUTH_COOKIE_SECRET: "build-time-placeholder-not-a-real-secret-0000",
    },
  });
  process.exitCode = result.status ?? 1;
} finally {
  for (const file of moved) renameSync(`${file}.cf-build-aside`, file);
}
