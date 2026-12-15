-- Paste into Supabase > SQL Editor > Run. Same tables as drizzle/0000_init.sql, plus row-level security.
-- Safe to re-run: it only adds what is missing. Use this OR `npm run db:migrate`, never both (the migration would fail on tables that already exist).

CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  venue text DEFAULT '' NOT NULL,
  starts_at timestamptz,
  created_at timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  token text NOT NULL,
  attendee_name text NOT NULL,
  email text,
  phone text,
  status text DEFAULT 'valid' NOT NULL,
  used_at timestamptz,
  used_by text,
  used_by_label text,
  emailed_at timestamptz,
  whatsapp_shared_at timestamptz,
  created_at timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS scan_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  ticket_id uuid REFERENCES tickets(id) ON DELETE SET NULL,
  validator_id text NOT NULL,
  validator_label text,
  result text NOT NULL,
  scanned_at timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS validators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  email text NOT NULL UNIQUE,
  invited_by text,
  created_at timestamptz DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS tickets_token_idx ON tickets (token);
CREATE INDEX IF NOT EXISTS tickets_event_idx ON tickets (event_id);
CREATE INDEX IF NOT EXISTS scan_log_event_idx ON scan_log (event_id, scanned_at);

-- Supabase exposes the public schema over its REST API. Without RLS, anyone holding the (public) anon key
-- could read guest emails, phone numbers and ticket tokens. With RLS on and no policies, only the app's
-- direct Postgres connection (the DATABASE_URL role, which bypasses RLS) can touch these tables.
ALTER TABLE events   ENABLE ROW LEVEL SECURITY;
ALTER TABLE tickets  ENABLE ROW LEVEL SECURITY;
ALTER TABLE scan_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE validators ENABLE ROW LEVEL SECURITY;
