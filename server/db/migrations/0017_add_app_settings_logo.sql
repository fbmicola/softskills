-- Optional institute logo on the app_settings singleton, stored the same
-- way as student photos (bytea + mime type). NULL in both columns means no
-- logo is configured; the pair is kept consistent by the application layer
-- (settings.service.ts), mirroring the students table's approach.

ALTER TABLE app_settings ADD COLUMN logo BYTEA;
ALTER TABLE app_settings ADD COLUMN logo_mime_type TEXT;
