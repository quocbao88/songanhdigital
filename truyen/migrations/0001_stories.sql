CREATE TABLE stories (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  topic TEXT NOT NULL,
  cover_url TEXT,
  source_url TEXT UNIQUE,
  permission TEXT NOT NULL,
  language TEXT NOT NULL CHECK (language = 'vi'),
  lesson INTEGER CHECK (lesson BETWEEN 1 AND 83),
  mode TEXT NOT NULL CHECK (mode IN ('pages', 'article')),
  page_count INTEGER NOT NULL CHECK (page_count >= 1),
  revision TEXT NOT NULL
) STRICT;

CREATE INDEX stories_catalog ON stories (title, id);

CREATE TABLE story_blocks (
  story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  page INTEGER NOT NULL CHECK (page >= 1),
  position INTEGER NOT NULL CHECK (position >= 0),
  kind TEXT NOT NULL CHECK (kind IN ('text', 'heading', 'image')),
  value TEXT NOT NULL,
  alt TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (story_id, page, position)
) STRICT, WITHOUT ROWID;
