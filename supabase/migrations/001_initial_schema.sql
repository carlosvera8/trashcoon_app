-- =============================================================================
-- Trashcoon App — Initial Schema
-- Run this in the Supabase SQL editor (Dashboard > SQL Editor > New Query)
-- =============================================================================

-- Enable PostGIS extension (available on all Supabase projects)
CREATE EXTENSION IF NOT EXISTS postgis;

-- Enable pg_cron for auto-expiry jobs (enable in Supabase Dashboard > Database > Extensions first)
-- CREATE EXTENSION IF NOT EXISTS pg_cron;

-- =============================================================================
-- USERS
-- Mirrors Supabase Auth (auth.users) with app-specific profile data.
-- id is the same UUID as auth.users.id — Supabase Auth is the source of truth.
-- =============================================================================
CREATE TABLE users (
    id              UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    username        TEXT UNIQUE NOT NULL,
    display_name    TEXT,
    avatar_url      TEXT,
    bio             TEXT,
    posts_count     INTEGER NOT NULL DEFAULT 0,
    claims_count    INTEGER NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================================
-- CATEGORIES
-- Lookup table for post categories. Seeded below.
-- =============================================================================
CREATE TABLE categories (
    id      SERIAL PRIMARY KEY,
    slug    TEXT UNIQUE NOT NULL,
    label   TEXT NOT NULL,
    icon    TEXT NOT NULL    -- emoji used in the mobile UI
);

-- =============================================================================
-- POSTS
-- Core table. location is a PostGIS POINT geometry (WGS84 / SRID 4326).
-- =============================================================================
CREATE TABLE posts (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category_id     INTEGER NOT NULL REFERENCES categories(id),

    title           TEXT NOT NULL,
    description     TEXT,

    -- Array of Supabase Storage public URLs (up to 5 images per post)
    image_urls      TEXT[] NOT NULL DEFAULT '{}',
    -- First image resized to 400px width — used for map markers and list thumbnails
    thumbnail_url   TEXT,

    -- PostGIS geometry: POINT(longitude latitude) in WGS84
    location        GEOMETRY(Point, 4326) NOT NULL,
    -- Human-readable hint like "near Elm St & 5th Ave" (reverse geocoded on client)
    address_hint    TEXT,

    status          TEXT NOT NULL DEFAULT 'available'
                        CHECK (status IN ('available', 'claimed', 'expired', 'removed')),

    claimed_by      UUID REFERENCES users(id) ON DELETE SET NULL,
    claimed_at      TIMESTAMPTZ,

    -- Posts auto-expire after 72 hours if not claimed or manually expired
    expires_at      TIMESTAMPTZ NOT NULL DEFAULT now() + INTERVAL '72 hours',

    view_count      INTEGER NOT NULL DEFAULT 0,
    save_count      INTEGER NOT NULL DEFAULT 0,

    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Spatial index — CRITICAL for ST_DWithin performance at scale
-- Without this, every map query does a full table scan.
CREATE INDEX posts_location_gist ON posts USING GIST (location);

-- Standard indexes for common query patterns
CREATE INDEX posts_status_idx     ON posts (status);
CREATE INDEX posts_author_idx     ON posts (author_id);
CREATE INDEX posts_created_idx    ON posts (created_at DESC);
CREATE INDEX posts_expires_idx    ON posts (expires_at) WHERE status = 'available';

-- =============================================================================
-- SAVED POSTS (bookmarks)
-- =============================================================================
CREATE TABLE saved_posts (
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    post_id     UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    saved_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, post_id)
);

-- =============================================================================
-- REPORTS (abuse/moderation)
-- =============================================================================
CREATE TABLE reports (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    post_id     UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    reason      TEXT NOT NULL CHECK (reason IN (
                    'spam', 'inappropriate', 'already_gone', 'wrong_location', 'other'
                )),
    note        TEXT,
    resolved    BOOLEAN NOT NULL DEFAULT false,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (reporter_id, post_id)   -- one report per user per post
);

-- =============================================================================
-- TRIGGERS: auto-update updated_at on every UPDATE
-- =============================================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER posts_updated_at
    BEFORE UPDATE ON posts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- =============================================================================
-- ROW-LEVEL SECURITY (RLS)
-- Defense in depth: enforces auth at the DB layer even if FastAPI is bypassed.
-- =============================================================================

ALTER TABLE posts       ENABLE ROW LEVEL SECURITY;
ALTER TABLE users       ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports     ENABLE ROW LEVEL SECURITY;

-- Posts: anyone can read non-removed posts
CREATE POLICY "posts_public_read" ON posts
    FOR SELECT TO anon, authenticated
    USING (status != 'removed');

-- Posts: authenticated users can create their own posts
CREATE POLICY "posts_author_insert" ON posts
    FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = author_id);

-- Posts: authors can update their own posts
CREATE POLICY "posts_author_update" ON posts
    FOR UPDATE TO authenticated
    USING (auth.uid() = author_id);

-- Posts: authors can soft-delete (status='removed') their own posts
CREATE POLICY "posts_author_delete" ON posts
    FOR DELETE TO authenticated
    USING (auth.uid() = author_id);

-- Users: anyone can read public profiles
CREATE POLICY "users_public_read" ON users
    FOR SELECT TO anon, authenticated
    USING (true);

-- Users: users can only insert/update their own profile row
CREATE POLICY "users_own_write" ON users
    FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = id);

CREATE POLICY "users_own_update" ON users
    FOR UPDATE TO authenticated
    USING (auth.uid() = id);

-- Saved posts: users can only manage their own saves
CREATE POLICY "saved_own_all" ON saved_posts
    FOR ALL TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Reports: authenticated users can create reports; only see their own
CREATE POLICY "reports_insert" ON reports
    FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = reporter_id);

CREATE POLICY "reports_own_read" ON reports
    FOR SELECT TO authenticated
    USING (auth.uid() = reporter_id);

-- =============================================================================
-- AUTO-EXPIRY via pg_cron
-- Enable pg_cron in Supabase Dashboard > Database > Extensions, then uncomment:
-- =============================================================================
-- SELECT cron.schedule(
--     'expire-old-posts',
--     '0 * * * *',    -- every hour
--     $$UPDATE posts SET status = 'expired'
--       WHERE status = 'available' AND expires_at < now()$$
-- );
