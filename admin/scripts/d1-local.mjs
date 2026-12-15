// D1 giả bằng SQLite có sẵn trong Node (node:sqlite), dùng chung cho bộ chạy thử của admin và trang học.
// Cả hai cùng mở một file trong admin/.local/ nên có chung tài khoản, giống bản thật dùng chung một D1.
import {mkdirSync, readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';

const adminRoot = new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');

/** name: tên file (không có đường dẫn) trong admin/.local/. */
export function openD1(name = 'dev.sqlite') {
  if (!/^[\w.-]+$/.test(name)) throw new Error('LOCAL_DB chỉ là tên file trong admin/.local/');
  mkdirSync(join(adminRoot, '.local'), {recursive: true});
  const sqlite = new DatabaseSync(join(adminRoot, '.local', name));
  sqlite.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000; CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY)');
  const dir = join(adminRoot, 'migrations');
  for (const f of readdirSync(dir).sort()) {
    if (sqlite.prepare('SELECT 1 FROM _migrations WHERE name = ?').get(f)) continue;
    sqlite.exec(readFileSync(join(dir, f), 'utf8'));
    sqlite.prepare('INSERT INTO _migrations (name) VALUES (?)').run(f);
    console.log('migration:', f);
  }

  // Giả lập phần D1 mà Worker dùng: prepare/bind/first/all/run/batch
  class Stmt {
    constructor(sql, params = []) {
      this.sql = sql;
      this.params = params;
    }
    bind(...p) {
      return new Stmt(this.sql, p.map((v) => (v === undefined ? null : typeof v === 'boolean' ? Number(v) : v)));
    }
    async first(col) {
      const row = sqlite.prepare(this.sql).get(...this.params);
      if (!row) return null;
      return col ? (row[col] ?? null) : {...row};
    }
    async all() {
      return {results: sqlite.prepare(this.sql).all(...this.params).map((r) => ({...r})), success: true};
    }
    async run() {
      const r = sqlite.prepare(this.sql).run(...this.params);
      return {success: true, meta: {changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid)}};
    }
  }
  return {
    sqlite,
    prepare: (sql) => new Stmt(sql),
    async batch(stmts) {
      sqlite.exec('BEGIN');
      try {
        const out = stmts.map((s) => ({results: sqlite.prepare(s.sql).all(...s.params).map((r) => ({...r})), success: true}));
        sqlite.exec('COMMIT');
        return out;
      } catch (e) {
        sqlite.exec('ROLLBACK');
        throw e;
      }
    },
  };
}
