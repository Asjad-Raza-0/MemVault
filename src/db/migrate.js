// Idempotent SQL migration runner for local SQLite / Docker deployments.
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

export async function runMigrations(db, migrationsDir) {
  await db.exec(
    "CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL);"
  );
  const rows = (await db.prepare("SELECT name FROM _migrations").all()).results || [];
  const applied = new Set(rows.map((r) => r.name));
  const files = readdirSync(migrationsDir)
    .filter((f) => /^\d+.*\.sql$/i.test(f))
    .sort();

  const freshlyApplied = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = readFileSync(resolve(migrationsDir, file), "utf8");
    await db.exec(sql);
    await db
      .prepare("INSERT INTO _migrations (name, applied_at) VALUES (?, ?)")
      .bind(file, new Date().toISOString())
      .run();
    freshlyApplied.push(file);
  }
  return freshlyApplied;
}
