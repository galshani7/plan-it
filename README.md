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
- [x] Connections: Moodle deadlines, Gmail (starred / "Plan It" label), Google Tasks and Google Calendar, one-way and read-only
- [ ] Courses, exams and the study plan

## Connections (Moodle, Gmail, Google Tasks, Calendar)

Everything flows **one way, into Plan It**, and only with read-only access. Set it up in the app under **Connections** (🔌).

1. **Database:** run the latest `supabase/schema.sql` once more in the SQL Editor. It's safe to re-run and adds the connection tables.
2. **Moodle:** paste your Moodle calendar export link (Moodle → Calendar → Export calendar → All events → Get calendar URL).
   - Deadlines from today on go straight into **University**. "Opens" events are skipped.
   - If a date changes in Moodle, the task updates. Your own edits are kept until Moodle changes that item again.
   - Syncs when you open the app (at most every 15 minutes), on **Sync now**, and daily via the optional cron below.
3. **Google accounts (personal and uni):** in Connections, add an account by name. The page shows a Google Apps Script with that account's private key filled in. Paste it into script.google.com in that account and run `setup` once. From then on it runs every 15 minutes inside your Google account and sends:
   - starred emails, and emails labeled `Plan It`, from the last 90 days → Inbox, with a link back to the email;
   - Google Tasks → Inbox (completing one in Google marks it done here);
   - the next 30 days of your main Google Calendar → shown on Today and Upcoming.

   The script only has *view* permissions for Gmail, Tasks and Calendar. It talks to Supabase with the publishable key plus its own Plan It key; only the key's SHA-256 is stored, and you can disconnect an account any time.
4. **Deleting an imported task** means it won't be imported again (Undo brings it back).

**Optional daily Moodle cron (Vercel):** `vercel.json` calls `/api/cron/moodle` at 06:00 Israel time. To enable it, add two **server-only** environment variables in Vercel:
- `CRON_SECRET`: any long random string;
- `SUPABASE_SECRET_KEY`: Supabase → Project Settings → API Keys → secret key.

Never prefix the secret key with `NEXT_PUBLIC_`. Without these, Moodle still syncs whenever you open the app.

## Deploy

Every push to `main` deploys to Vercel automatically, and every other branch or PR gets a preview URL.
