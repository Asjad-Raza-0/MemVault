// D1-compatible wrapper over Node.js built-in `node:sqlite` (Node >= 22.5, zero native addons).
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

function wrapStmt(raw, sql, bound = []) {
  return {
    _sql: sql,
    _bound: bound,
    bind(...params) {
      return wrapStmt(raw, sql, params);
    },
    async first(col) {
      const stmt = raw.prepare(sql);
      const row = stmt.get(...bound);
      if (row === undefined) return null;
      return col ? row[col] : row;
    },
    async all() {
      const stmt = raw.prepare(sql);
      const rows = stmt.all(...bound);
      return { results: rows || [], success: true };
    },
    async run() {
      const stmt = raw.prepare(sql);
      const info = stmt.run(...bound);
      return {
        success: true,
        meta: {
          changes: Number(info.changes || 0),
          last_row_id: Number(info.lastInsertRowid || 0)
        }
      };
    }
  };
}

export function openSqliteD1(dbPath) {
  if (dbPath !== ":memory:") {
    mkdirSync(dirname(dbPath), { recursive: true });
  }
  const raw = new DatabaseSync(dbPath);
  raw.exec("PRAGMA journal_mode = WAL;");
  raw.exec("PRAGMA foreign_keys = ON;");
  raw.exec("PRAGMA busy_timeout = 5000;");

  return {
    _raw: raw,
    prepare(sql) {
      return wrapStmt(raw, sql, []);
    },
    async batch(stmts) {
      const out = [];
      raw.exec("BEGIN IMMEDIATE;");
      try {
        for (const s of stmts) {
          out.push(await s.run());
        }
        raw.exec("COMMIT;");
      } catch (e) {
        try { raw.exec("ROLLBACK;"); } catch { /* ignore */ }
        throw e;
      }
      return out;
    },
    async exec(sql) {
      raw.exec(sql);
      return { count: 1 };
    },
    close() {
      raw.close();
    }
  };
}
