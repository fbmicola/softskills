CREATE TABLE tutor_preferences (
  tutor_id UUID PRIMARY KEY REFERENCES tutor (id) ON DELETE CASCADE,
  accent_color TEXT NOT NULL DEFAULT '#1D9E75',
  density TEXT NOT NULL DEFAULT 'comfortable' CHECK (density IN ('comfortable', 'compact')),
  sidebar_collapsed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
