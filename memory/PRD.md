# PRD — Time I Left For You

## Summary
A digital "time capsule" mobile app, built as a birthday gift for Darya. Distributed as a web PWA (added to her iPhone home screen like a real app). All letters/videos are date-locked and can't be opened until their unlock date. Hidden mood-triggered letters are always available. UI: English. Admin panel for the boyfriend to manage all content.

## What changed (v2)
- Full English translation: splash, timeline, capsule detail, mini-games, admin panel
- App rename: "Time I Left For You" (Turkish "Sana Bıraktığım Zaman" retired)
- Seed content rewritten in English
- Date format: `MMM D, YYYY` and countdown `Xd Yh` / `Xh Ym`
- Splash admin secret-dot removed (admin reachable only via direct `/admin` URL — Darya can't stumble on it)
- App display name + slug updated in `app.json`

## Architecture (unchanged)
- Backend: FastAPI + MongoDB; `/api` prefix; idempotent seed of 10 capsules on startup
- Frontend: Expo Router (React Native) served as web PWA, mobile-first
- Auth: single-password admin (Bearer token). `ADMIN_PASSWORD` in `.env`

## Screens
1. `/` — Cinematic splash ("Hello Darya." → "Open the Time Capsule")
2. `/timeline` — Vertical timeline of 7 dated capsules + 3 hidden letters
3. `/capsule/[id]` — Letter title + body + optional video + optional mini-game
4. `/admin` — Password-gated CRUD (Boyfriend's private screen)

## Data Model (`capsules`)
- `id`, `type` ("date" | "hidden"), `title`, `body`, `unlock_date` (ISO), `trigger_label`, `video_base64`, `mini_game_type` ("love-meter" | "memory-quiz" | null), `order`, `created_at`

## API
- `GET /api/capsules` — public list (locked ones hide body)
- `GET /api/capsules/{id}` — locked returns 423 "It's not time yet"
- `POST /api/admin/login` — password → token
- `GET/POST/PUT/DELETE /api/admin/capsules[/{id}]` — Bearer token required
- `POST /api/admin/seed` — idempotent seed

## Mini Games
- LoveMeter: hold-to-fill button, 0→100%
- MemoryQuiz: 3 playful "do you remember?" multiple-choice items

## Distribution (iPhone)
There are two real paths to get this on Darya's iPhone:

1. **PWA (zero cost, recommended)** — Press "Publish" in Emergent → send Darya the link → she opens it in Safari → Share → "Add to Home Screen". The "D" gold-on-black icon appears on her home screen and behaves like a native app. Auto-updates whenever the boyfriend edits content via `/admin`.

2. **Native iOS build (paid, requires Apple Developer Program $99/year)** — Required for any direct install that's not via App Store. Emergent's Publish flow can produce iOS builds, then the boyfriend distributes via TestFlight (free for testers, builds expire every 90 days) or Ad-Hoc (requires her UDID).

The PWA path is what the codebase is optimized for; no App Store, no Apple ID, automatic updates.

## Test Credentials
See `/app/memory/test_credentials.md`.
