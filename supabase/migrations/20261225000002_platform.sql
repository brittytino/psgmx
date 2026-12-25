-- Platform tables: organisation settings and encrypted service credentials,
-- plus the changes an older database needs to catch up with the baseline.
--
-- Every statement is idempotent. On a fresh install most of it is a no-op.

-- ---------------------------------------------------------------------------
-- 1. Organisation settings
-- ---------------------------------------------------------------------------
-- One row per section. Only the values the Placement Representative changed
-- are stored; public.default_org_settings() supplies everything else.
CREATE TABLE IF NOT EXISTS public.org_settings (
    key        TEXT PRIMARY KEY,
    value      JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    CONSTRAINT org_settings_value_is_object CHECK (jsonb_typeof(value) = 'object')
);
COMMENT ON TABLE public.org_settings IS 'Institution-wide configuration, edited by the Placement Representative. Written only through update_org_settings().';

-- Service credentials (SMTP, AI keys...) entered in the admin console. The web
-- server encrypts them with APP_ENCRYPTION_KEY before they reach the database.
CREATE TABLE IF NOT EXISTS public.org_secrets (
    key        TEXT PRIMARY KEY,
    ciphertext TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by UUID REFERENCES public.users(id) ON DELETE SET NULL
);
COMMENT ON TABLE public.org_secrets IS 'AES-256-GCM ciphertext only. Service role access only; never exposed to a client.';

-- ---------------------------------------------------------------------------
-- 2. Catch-up for databases created from an older release
-- ---------------------------------------------------------------------------
ALTER TABLE public.daily_five_attempts ADD COLUMN IF NOT EXISTS answers JSONB;

CREATE TABLE IF NOT EXISTS public.app_release_notes (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    version      TEXT NOT NULL UNIQUE,
    title        TEXT NOT NULL,
    highlights   TEXT[] NOT NULL DEFAULT '{}',
    description  TEXT,
    release_date DATE NOT NULL DEFAULT CURRENT_DATE,
    platform     TEXT NOT NULL DEFAULT 'all' CHECK (platform IN ('android', 'ios', 'all')),
    is_published BOOLEAN NOT NULL DEFAULT true,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Section names are configurable, so they are no longer limited to G1 and G2.
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_batch_check;
ALTER TABLE public.users ALTER COLUMN batch SET DEFAULT '';

ALTER TABLE public.app_config
    ALTER COLUMN update_message SET DEFAULT 'A new version of the app is available.',
    ALTER COLUMN github_release_url DROP DEFAULT,
    ALTER COLUMN rollout_stage SET DEFAULT 'full';
ALTER TABLE public.collaboration_posts
    ALTER COLUMN disclaimer SET DEFAULT 'Community information only. This is not an official placement drive; confirm every opportunity with your placement office.';
ALTER TABLE public.quests ALTER COLUMN bank_origin SET DEFAULT 'original';

-- Old releases kept portal passwords in plain text on public.users, where any
-- "select *" returned them. Move them out of the API schema's reach.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'ecampus_password'
    ) THEN
        CREATE SCHEMA IF NOT EXISTS legacy;
        REVOKE ALL ON SCHEMA legacy FROM PUBLIC, anon, authenticated;
        CREATE TABLE IF NOT EXISTS legacy.users_ecampus_password (
            user_id UUID PRIMARY KEY,
            ecampus_password TEXT NOT NULL,
            moved_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        EXECUTE 'INSERT INTO legacy.users_ecampus_password (user_id, ecampus_password)
                 SELECT id, ecampus_password FROM public.users WHERE ecampus_password IS NOT NULL
                 ON CONFLICT (user_id) DO NOTHING';
        ALTER TABLE public.users DROP COLUMN ecampus_password CASCADE;
    END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- 3. Accounts can be removed
-- ---------------------------------------------------------------------------
-- "Who did this" references used to block deleting an account. They now clear
-- (or cascade, for rows that belong to the person).
DO $$
DECLARE
    fk RECORD;
BEGIN
    FOR fk IN
        SELECT c.conname, c.conrelid::regclass AS tbl, a.attname AS col, a.attnotnull AS required,
               c.conrelid::regclass::text || '.' || a.attname AS ref
        FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
        WHERE c.contype = 'f'
          AND c.connamespace = 'public'::regnamespace
          AND c.confrelid = 'public.users'::regclass
          AND cardinality(c.conkey) = 1
          AND c.confdeltype IN ('a', 'r')
    LOOP
        EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', fk.tbl, fk.conname);
        IF replace(fk.ref, 'public.', '') IN ('mentor_assignments.mentor_id', 'placement_log_entries.user_id') THEN
            EXECUTE format('ALTER TABLE %s ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES public.users(id) ON DELETE CASCADE',
                           fk.tbl, fk.conname, fk.col);
        ELSE
            IF fk.required THEN
                EXECUTE format('ALTER TABLE %s ALTER COLUMN %I DROP NOT NULL', fk.tbl, fk.col);
            END IF;
            EXECUTE format('ALTER TABLE %s ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES public.users(id) ON DELETE SET NULL',
                           fk.tbl, fk.conname, fk.col);
        END IF;
    END LOOP;
END;
$$;

-- ---------------------------------------------------------------------------
-- 4. Storage buckets
-- ---------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES
    ('branding', 'branding', true, 2097152, ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/x-icon', 'image/vnd.microsoft.icon']),
    ('quests', 'quests', false, 1048576, NULL),
    ('student-media', 'student-media', false, 12582912, NULL)
ON CONFLICT (id) DO NOTHING;
