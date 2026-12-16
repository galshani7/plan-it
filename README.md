# Plan It

Tasks, deadlines and exams for university, work and personal life.
See [DESIGN.md](DESIGN.md) for the full plan and milestones.

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in your Supabase URL + publishable key
npm run dev                  # http://localhost:3000
```

## Supabase setup (once)

1. Create a project at supabase.com.
2. **SQL Editor → New query**: paste [`supabase/schema.sql`](supabase/schema.sql) and click Run.
3. **Project Settings → API Keys**: copy the *publishable* key. Copy the project URL from **Data API**. Put both in `.env.local`.
4. **Authentication → URL Configuration**:
   - Site URL: your Vercel URL, or `http://localhost:3000` for now.
   - Redirect URLs: add `http://localhost:3000/auth/callback` and `https://<your-app>.vercel.app/auth/callback`.
5. On Vercel, add the same two `NEXT_PUBLIC_SUPABASE_*` variables under Project → Settings → Environment Variables.

Sign-in uses an email magic link. Tasks created before login existed are imported once, on first sign-in in that browser.

## Quick add syntax

Type into the top input, e.g. `Submit HW3 #uni tomorrow 23:59 !high`

| Token | Meaning |
|---|---|
| `#uni`, `#work`, `#personal` | Area (any prefix of the area name) |
| `!high` / `!h` / `!!!`, `!med` / `!m` / `!!`, `!low` / `!l` | Priority |
| `today`, `tomorrow` / `tmr`, `mon`…`sun` | Due date |
| `24/12`, `24/12/2026` | Due date (day/month) |
| `14:00`, `9:30` | Due time (today if no date given) |

Press `N` anywhere to jump to the input.

## Status

- [x] Milestone 0: Next.js + Tailwind, deploys on Vercel from GitHub
- [x] Milestone 1: tasks with areas, due dates, priority and status, saved in Supabase
- [x] Milestone 6 (moved up): Supabase database + email sign-in, data syncs across devices
- [ ] Milestone 2: Today / Upcoming / By Area views

## Deploy

Every push to `main` deploys to Vercel automatically, and every other branch or PR gets a preview URL.
