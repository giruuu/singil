import initSqlJs, { type SqlValue } from "sql.js";
import wasm from "sql.js/dist/sql-wasm-browser.wasm?url";
import { schema } from "../../src/infrastructure/schema";

const key = "singil_e2e_db";
export async function openDatabase() {
  const SQL = await initSqlJs({ locateFile: () => wasm });
  const saved = localStorage.getItem(key);
  const db = new SQL.Database(saved ? Uint8Array.from(atob(saved), c => c.charCodeAt(0)) : undefined);
  db.run(schema);
  let txDepth = 0;

  function persist() {
    if (txDepth) return;
    // sql.js export closes and reopens SQLite, resetting connection-local PRAGMAs.
    const bytes = db.export();
    db.run("PRAGMA foreign_keys = ON; PRAGMA recursive_triggers = ON;");
    let binary = "";
    for (let i = 0; i < bytes.length; i += 8192)
      binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    localStorage.setItem(key, btoa(binary));
  }

  function getAllSync<T>(sql: string, ...params: unknown[]): T[] {
    const statement = db.prepare(sql);
    try {
      statement.bind(params as SqlValue[]);
      const rows: T[] = [];
      while (statement.step()) rows.push(statement.getAsObject() as T);
      return rows;
    } finally {
      statement.free();
    }
  }

  return {
    getAllSync,
    getFirstSync<T>(sql: string, ...params: unknown[]): T | null {
      return getAllSync<T>(sql, ...params)[0] ?? null;
    },
    execSync(sql: string) {
      db.run(sql);
      persist();
    },
    runSync(sql: string, ...params: unknown[]) {
      db.run(sql, params as SqlValue[]);
      const lastInsertRowId = Number(db.exec("SELECT last_insert_rowid()")[0].values[0][0]);
      persist();
      return { lastInsertRowId };
    },
    withTransactionSync(fn: () => void) {
      if (txDepth > 0) throw new Error("Nested transactions are not supported");
      db.run("BEGIN");
      txDepth++;
      try {
        fn();
        db.run("COMMIT");
      } catch (error) {
        db.run("ROLLBACK");
        throw error;
      } finally {
        txDepth--;
      }
      persist();
    },
  };
}
