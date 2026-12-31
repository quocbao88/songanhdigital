import {mkdirSync, readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';

export const localDir = new URL('../.local/', import.meta.url);
export const linksSchema = readFileSync(new URL('../migrations/0002_source_links.sql', import.meta.url), 'utf8');

export function drafts() {
  mkdirSync(localDir, {recursive: true});
  const db = new DatabaseSync(fileURLToPath(new URL('drafts.sqlite', localDir)));
  db.exec(`PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS drafts (
      id TEXT PRIMARY KEY,
      source_url TEXT NOT NULL UNIQUE,
      data TEXT NOT NULL,
      approved INTEGER NOT NULL DEFAULT 0 CHECK (approved IN (0, 1))
    ) STRICT;`);
  db.exec(linksSchema);
  return db;
}
