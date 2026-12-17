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

1. Create a project at supabase.com. Choose region **Frankfurt (eu-central-1)**.
2. **SQL Editor → New query**: paste [`supabase/schema.sql`](supabase/schema.sql) and click **Run**. Re-run it whenever it changes; it's safe to repeat.
3. **Authentication → Sign In / Providers → Email**: turn **off** "Confirm email" and save. Sign-in is email + password, so Plan It never sends emails.
4. **Authentication → URL Configuration**: set Site URL to `http://localhost:3000` for now (your Vercel URL later).
5. **Project Settings → API Keys**: copy the *publishable* key. Copy the project URL (shown under **Data API** / **Connect**). Put both in `.env.local` (see `.env.example`), then restart `npm run dev`.
6. Open the app, choose **Create your account**, and sign up. Then turn **off** "Allow new users to sign up" (Authentication → Sign In / Providers) so nobody else can create an account.
7. On Vercel: add the same two `NEXT_PUBLIC_SUPABASE_*` variables under Project → Settings → Environment Variables, then redeploy.

Forgot your password? In Supabase go to Authentication → Users → your user → set a new password.

## Quick add syntax

Type into the top input, e.g. `Submit HW3 #uni tomorrow 23:59 !high`. Without `#area` the task goes to the **Inbox**, so you can sort it later.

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
- [x] Core loop: Inbox (sort one card at a time), Plan your day (top 3), Today, Upcoming, Areas
- [x] Delights: done animation, confetti on clearing your top 3, streak, warm theme
- [ ] Courses, exams and the study plan

## Deploy

Every push to `main` deploys to Vercel automatically, and every other branch or PR gets a preview URL.
