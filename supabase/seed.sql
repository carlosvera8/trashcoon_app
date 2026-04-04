-- =============================================================================
-- Trashcoon App — Seed Data
-- Run AFTER 001_initial_schema.sql
-- =============================================================================

-- Categories
INSERT INTO categories (slug, label, icon) VALUES
    ('furniture',   'Furniture',    '🪑'),
    ('appliances',  'Appliances',   '🍳'),
    ('electronics', 'Electronics',  '📺'),
    ('clothing',    'Clothing',     '👕'),
    ('books',       'Books',        '📚'),
    ('tools',       'Tools',        '🔧'),
    ('sports',      'Sports',       '⚽'),
    ('other',       'Other',        '📦')
ON CONFLICT (slug) DO NOTHING;

-- =============================================================================
-- TEST POSTS (for local development)
-- Requires a test user to exist in auth.users first.
-- Replace TEST_USER_ID with a real UUID from your Supabase auth.users table.
-- =============================================================================
-- INSERT INTO users (id, username, display_name) VALUES
--     ('TEST_USER_ID', 'testuser', 'Test User');
--
-- INSERT INTO posts (author_id, category_id, title, description, image_urls, thumbnail_url, location, address_hint) VALUES
--     ('TEST_USER_ID', 1, 'Brown leather couch', 'Good condition, just needs a new home',
--      ARRAY['https://picsum.photos/seed/couch/800/600'],
--      'https://picsum.photos/seed/couch/400/300',
--      ST_SetSRID(ST_MakePoint(-73.9857, 40.7484), 4326),   -- NYC example
--      'Near 34th St & 7th Ave'),
--
--     ('TEST_USER_ID', 2, 'Microwave — works great', NULL,
--      ARRAY['https://picsum.photos/seed/micro/800/600'],
--      'https://picsum.photos/seed/micro/400/300',
--      ST_SetSRID(ST_MakePoint(-73.9900, 40.7500), 4326),
--      'Near Penn Station');
