# Plan It

Tasks, deadlines and exams for university, work and personal life.
See [DESIGN.md](DESIGN.md) for the full plan and milestones.

## Run locally

```bash
npm install
npm run dev      # http://localhost:3000
```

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
- [x] Milestone 1: tasks with areas, due dates, priority and status, saved in the browser (localStorage)
- [ ] Milestone 2: Today / Upcoming / By Area views

## Deploy

Every push to `main` deploys to Vercel automatically, and every other branch or PR gets a preview URL.
