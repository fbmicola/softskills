-- Global application settings, a true singleton: exactly one row, seeded
-- here so the application never has to lazily create it. Shaped to hold
-- more global settings later; this change only adds the idle timeout.

CREATE TABLE app_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  idle_timeout_minutes INT NOT NULL DEFAULT 5 CHECK (idle_timeout_minutes BETWEEN 1 AND 120)
);

INSERT INTO app_settings DEFAULT VALUES;
