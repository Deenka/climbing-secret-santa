// Creates the tables. Run with: npm run db:setup
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { databaseUrl } from "./env.mjs";

const sql = neon(databaseUrl());
const schema = readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8");

// The HTTP driver runs one statement per request.
const statements = schema
  .split(/;\s*$/m)
  .map((statement) => statement.replace(/^\s*--.*$/gm, "").trim())
  .filter(Boolean);

for (const statement of statements) {
  await sql.query(statement);
  console.log(`ok: ${statement.split("\n")[0].slice(0, 70)}`);
}
console.log("Schema is up to date.");
