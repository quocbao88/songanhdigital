CREATE TABLE IF NOT EXISTS source_links (
  url TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  topic TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('truyenthieunhi', 'readkidz'))
) STRICT;

CREATE INDEX IF NOT EXISTS source_links_listing ON source_links (title, url);
