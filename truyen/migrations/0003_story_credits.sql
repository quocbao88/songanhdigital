ALTER TABLE stories ADD COLUMN credits TEXT CHECK (credits IS NULL OR json_valid(credits));
