# Trashcoon 🦝

Community-driven mobile app to find and share useful discarded items — like Waze, but for trash.

## Stack

| Layer | Tech |
|---|---|
| Mobile | React Native + Expo SDK (managed), Expo Router v3 |
| Maps | `react-native-maps` + Google Maps |
| Backend | Python 3.12 + FastAPI |
| Database | PostgreSQL + PostGIS (via Supabase) |
| Auth | Supabase Auth (JWT) |
| Storage | Supabase Storage |
| Hosting | Railway (backend), EAS (mobile builds) |

## Project Structure

```
trashcoon_app/
├── backend/          FastAPI app (Python)
├── mobile/           Expo React Native app (TypeScript)
├── supabase/         Database migrations and seed data
└── README.md
```

## Setup

### Prerequisites
- Node.js 20+ and npm
- Python 3.12+
- [Expo Go](https://expo.dev/go) app on your phone
- A [Supabase](https://supabase.com) account (free)
- A [Railway](https://railway.app) account (free)

### 1. Supabase Setup
1. Create a new Supabase project
2. In the SQL editor, run `supabase/migrations/001_initial_schema.sql`
3. Then run `supabase/seed.sql`
4. Create a Storage bucket named `post-images` (public read, authenticated write)
5. In Dashboard → Database → Extensions, enable `pg_cron`
6. Note your Project URL, Anon Key, Service Role Key, and JWT Secret

### 2. Backend Setup
```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env        # fill in your Supabase credentials
uvicorn app.main:app --reload --port 8000
```

Visit http://localhost:8000/docs to see the API.

### 3. Mobile Setup
```bash
cd mobile
npm install
cp .env.example .env        # fill in your Supabase keys and API URL
npx expo start
```

Scan the QR code with Expo Go on your phone.

> **Local dev tip:** Use your machine's LAN IP (e.g. `http://192.168.1.x:8000/api/v1`) as `EXPO_PUBLIC_API_URL` — `localhost` on a phone refers to the phone itself.

### 4. Google Maps API Key
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Enable: Maps SDK for Android, Maps SDK for iOS
3. Create an API key and add it to `mobile/.env` as `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`

## Development Phases

- [x] Phase 0 — Foundation (this commit)
- [ ] Phase 1 — Auth
- [ ] Phase 2 — Map + View posts
- [ ] Phase 3 — Create posts
- [ ] Phase 4 — Claim + Expire lifecycle
- [ ] Phase 5 — Profiles + Polish
- [ ] Phase 6 — Soft launch
