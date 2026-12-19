# DESIGN.md — "Plan It" (working name)

A personal planner for university, work and personal life: tasks with due dates, exam tracking with study plans, and built-in tips on staying organized.

Hosted on **GitHub** (code) and **Vercel** (deployment). Every push to `main` deploys automatically.

---

## 1. Goals

| Goal | What it means in practice |
|---|---|
| One place for everything | University, Work and Personal tasks live side by side, each with its own color |
| Never miss a deadline | Clear "Today / This week / Overdue" views, plus countdowns to due dates |
| Exams get special treatment | Exams have a date, a course and a study plan that splits prep into sessions |
| Help me organize, not just list | Short tips (Eisenhower matrix, time-blocking, Pomodoro and others) shown where they're useful |
| Works on phone and laptop | Responsive layout, fast to add a task in under 5 seconds |

**Not in scope for v1:** shared lists with other people, team features, native mobile apps.

---

## 2. Core concepts (domain model)

- **Area**: a top-level life category. Defaults: `University`, `Work`, `Personal`. The user can add more (e.g. `Health`, `Side project`). Each has a name, color and icon.
- **Course**: only inside the University area (e.g. "Algorithms", "AI"). Groups tasks and exams.
- **Task**: something to do. It has a title, an optional due date and time, a priority, a status and an area (plus an optional course).
- **Exam**: a special event with a date, a course, a location, a type (midterm/final/quiz) and the material it covers. It can generate **study sessions** (tasks linked to the exam).
- **Tip**: a short piece of organization advice, shown in context.

### Data model

```ts
type Area = {
  id: string;
  name: string;          // "University"
  color: string;         // "#6366F1"
  icon: string;          // "graduation-cap"
  order: number;
};

type Course = {
  id: string;
  areaId: string;        // always the University area
  name: string;          // "Intro to AI"
  semester?: string;     // "2026-27 A"
  color?: string;
};

type Task = {
  id: string;
  title: string;
  notes?: string;
  areaId: string;
  courseId?: string;
  examId?: string;       // set if this is a study session for an exam
  dueDate?: string;      // ISO date
  dueTime?: string;      // "23:59"
  priority: "low" | "medium" | "high";
  urgent: boolean;       // with priority, places the task in the Eisenhower matrix
  status: "todo" | "in_progress" | "done";
  estimateMinutes?: number;
  recurring?: "daily" | "weekly" | "monthly";
  createdAt: string;
  completedAt?: string;
};

type Exam = {
  id: string;
  courseId: string;
  title: string;         // "Final exam – Moed A"
  type: "quiz" | "midterm" | "final" | "other";
  date: string;          // ISO datetime
  location?: string;
  topics: string[];      // material to cover
  weight?: number;       // % of grade
  studyPlanGenerated: boolean;
};
```

---

## 3. Features

### MVP (v1)
1. **Quick add**: one input at the top. Typing `Submit HW3 #uni @algorithms tomorrow 23:59 !high` fills the area, course, due date and priority. A regular form is also available.
2. **Views**
   - **Today**: overdue (red), due today and "in progress".
   - **Upcoming**: the next 7 days, grouped by day.
   - **By Area**: tabs for University / Work / Personal.
   - **Course page**: all tasks and exams for one course.
3. **Exams**
   - An exam list with **countdown chips** ("12 days").
   - **Study plan generator**: you pick the exam, the topics and how many days before to start. The app spreads study sessions across those days, with a review session the day before the exam (spaced repetition).
4. **Task basics**: edit, complete, delete, set priority, set recurring tasks, filter and search.
5. **Tips panel**: a sidebar card with one tip at a time, chosen by context (see §6).
6. **Dark mode** and a responsive layout.

### v2 (nice to have)
- **Calendar view** (month/week) showing tasks and exams.
- **Eisenhower matrix view**: a 2×2 grid built from `priority` and `urgent`, with drag-and-drop between quadrants.
- **Pomodoro timer** attached to a task (25/5) that logs the time spent.
- **Weekly review page**: what you finished, what slipped, and planning for next week.
- **Stats**: tasks completed per area, a streak counter and hours studied per course.
- **Notifications**: browser push or an email reminder before deadlines.
- **Export to Google Calendar** (.ics file).
- **Hebrew / RTL support** (`dir="rtl"` with an i18n toggle).

---

## 4. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js 15 (App Router) + TypeScript** | Built for Vercel, deploys with no configuration |
| Styling | **Tailwind CSS** + **shadcn/ui** | Fast, good-looking components that you own as code |
| Icons | **lucide-react** | Clean, consistent icons |
| Dates | **date-fns** | Date math for due dates, countdowns and study plans |
| Database | **Supabase (Postgres)** | Free tier, with auth and an easy JS client |
| Auth | **Supabase Auth** (Google login + email) | Your data syncs between phone and laptop |
| State / fetching | Server Components + Server Actions; `zustand` for UI state | Simple, no extra API layer needed |
| Validation | **zod** | Validates forms and server actions |
| Hosting | **Vercel** | Preview deploys for every branch or PR |
| Code | **GitHub** | Version control, and the trigger for Vercel deploys |

> **Simpler alternative for a first version:** skip Supabase and save everything in `localStorage`. You get no login and no sync between devices, but you can ship in a weekend. Keep data access behind one `lib/data.ts` module so you can switch to Supabase later without touching the UI.

---

## 5. Pages and routes

```
/                      → redirect to /today (or a landing page if logged out)
/login                 → Google / email sign-in
/today                 → Today view
/upcoming              → Next 7 days
/area/[areaId]         → Tasks for one area
/course/[courseId]     → Course page (tasks + exams)
/exams                 → All exams + countdowns
/exams/[examId]        → Exam details + study plan
/tips                  → Full library of organization tips
/settings              → Areas, courses, theme, account
```

### Folder structure

```
src/
  app/
    (auth)/login/page.tsx
    (app)/layout.tsx          # sidebar + top bar
    (app)/today/page.tsx
    (app)/upcoming/page.tsx
    (app)/area/[areaId]/page.tsx
    (app)/course/[courseId]/page.tsx
    (app)/exams/page.tsx
    (app)/exams/[examId]/page.tsx
    (app)/tips/page.tsx
    (app)/settings/page.tsx
  components/
    task/TaskItem.tsx, TaskList.tsx, TaskForm.tsx, QuickAdd.tsx
    exam/ExamCard.tsx, Countdown.tsx, StudyPlanDialog.tsx
    tips/TipCard.tsx
    layout/Sidebar.tsx, TopBar.tsx
    ui/                       # shadcn components
  lib/
    data.ts                   # all DB access goes through here
    supabase.ts
    parseQuickAdd.ts          # "tomorrow !high #uni" → Task fields
    studyPlan.ts              # exam → study sessions
    tips.ts                   # tip content + selection logic
    dates.ts
  types/index.ts
```

---

## 6. Organization tips (content and logic)

Tips are stored as static data in `lib/tips.ts`. Each tip has a **trigger** that decides when it's shown.

| Tip | Shown when |
|---|---|
| **Eisenhower matrix**: sort tasks by urgent and important; do, schedule, delegate or drop. | You have more than 10 open tasks |
| **Eat the frog**: do the hardest task first thing in the morning. | Morning, with a high-priority task due today |
| **2-minute rule**: if it takes under 2 minutes, do it now. | A task has `estimateMinutes ≤ 2` |
| **Time-blocking**: put tasks into your calendar as time blocks. | Upcoming view, on a busy week |
| **Pomodoro**: 25 minutes of focus, then a 5-minute break. | A task is in progress for a long time |
| **Spaced repetition**: review material at growing intervals (1, 3 and 7 days). | You create an exam |
| **Active recall**: test yourself instead of rereading; do past exams. | 7 days or fewer before an exam |
| **Break it down**: split a big task into steps of 30 to 60 minutes. | A task with no subtasks is due in 3 or more days |
| **Weekly review**: spend 15 minutes on Sunday planning the week. | Sunday or Thursday evening |
| **Overdue triage**: reschedule or delete; don't let the list rot. | You have 3 or more overdue tasks |
| **Separate contexts**: finish work tasks during work hours and keep personal time free. | Viewing the Work area in the evening |

### Study plan algorithm (`lib/studyPlan.ts`)

```
input:  exam date, topics[], startDaysBefore (default 14), sessionsPerDay (default 1)
1. Available days = from today (or start date) until the day before the exam.
2. Keep the last day for "Full review + past exam".
3. Keep the second-to-last day for "Mock exam under time pressure".
4. Spread the topics evenly over the remaining days.
5. Add review sessions for each topic 3 and 7 days after its first session, if they fit (spaced repetition).
6. Create each session as a Task with examId set, so it appears in Today and Upcoming.
```

---

## 7. UI and visual design

**Layout (desktop)**
```
┌───────────────┬──────────────────────────────────────┬──────────────┐
│  Sidebar      │  [ + Quick add task…            ]    │  Tip card    │
│               │                                      │              │
│  Today        │  Today · Wed 16 Dec                  │  Next exam:  │
│  Upcoming     │  ── Overdue ─────────────            │  AI Final    │
│  Exams        │  ☐ Lab report     🎓 Uni   red       │  12 days     │
│  ──────       │  ── Due today ───────────            │              │
│  🎓 University │  ☐ HW3 Algorithms 🎓 23:59 !high     │  This week:  │
│  💼 Work       │  ☐ Send invoice   💼 17:00           │  ▓▓▓▓░░ 8/12 │
│  🏠 Personal   │  ☐ Gym            🏠                 │              │
│  ──────       │                                      │              │
│  Tips         │                                      │              │
│  Settings     │                                      │              │
└───────────────┴──────────────────────────────────────┴──────────────┘
```
**Mobile:** the sidebar becomes a bottom tab bar (Today, Upcoming, Exams, Areas), the tip card moves into Today, and a floating **+** button opens quick add.

**Visual language**
- Neutral background (`zinc-50` light / `zinc-950` dark), with color used only for areas and urgency.
- Area colors: University is indigo `#6366F1`, Work is amber `#F59E0B` and Personal is emerald `#10B981`.
- Urgency: overdue is red, due today is orange, and the rest are gray.
- Font: **Inter** (or **Rubik** if you add Hebrew).
- Rounded cards (`rounded-xl`), soft shadows and lots of white space.
- Small animation when a task is completed: a strike-through, then it fades out.

**Accessibility:** full keyboard navigation (`n` for a new task, `/` for search), visible focus rings, color plus an icon (never color alone) to show state, and WCAG AA contrast.

---

## 8. Database (Supabase)

Tables: `areas`, `courses`, `tasks`, `exams`, all with a `user_id uuid references auth.users`.

Turn on **Row Level Security** for every table, with a policy like:
```sql
create policy "own rows" on tasks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
```
On a user's first login, create the 3 default areas.

Environment variables (set them in Vercel → Project → Settings → Environment Variables, and in `.env.local` on your machine; **never commit them**):
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

---

## 9. GitHub and Vercel workflow

1. Create the project:
   ```bash
   npx create-next-app@latest plan-it --typescript --tailwind --eslint --app --src-dir
   cd plan-it
   npx shadcn@latest init
   ```
2. Create a GitHub repo, then push:
   ```bash
   git init && git add . && git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/<your-username>/plan-it.git
   git push -u origin main
   ```
3. In **Vercel**, go to **Add New → Project**, import the GitHub repo, add the env variables and click Deploy.
4. From then on:
   - Push to `main` to deploy to production.
   - Push a branch or open a PR to get a **preview URL**, so you can test before merging.
5. Make sure `.gitignore` includes `.env*.local` (create-next-app adds it).

---

## 10. Milestones

| # | Milestone | Done when |
|---|---|---|
| 0 | Setup | Next.js app is live on Vercel from GitHub |
| 1 | Tasks (local) | You can add, edit, complete and delete tasks with areas and due dates, saved to localStorage |
| 2 | Views | Today, Upcoming and By Area work, with overdue highlighting |
| 3 | Courses and exams | Course pages, an exam list with countdowns, and exam details |
| 4 | Study plan | The generator creates study-session tasks |
| 5 | Tips | The context-aware tip card and the /tips page work |
| 6 | Auth and DB | Supabase login works and data syncs across devices |
| 7 | Polish | Dark mode, mobile layout, keyboard shortcuts and empty states are done |
| 8 | v2 features | Calendar, Eisenhower view, Pomodoro and the weekly review are built |

---

## 11. Decisions (16 Dec 2026)

These replace earlier parts of this document where they differ.

**Basics**
- The app is for one user (the owner), with an English interface. Hebrew task titles show correctly through `dir="auto"`.
- Weeks start on Sunday, dates show as day/month, and times use a 24-hour clock.
- Data is stored in Supabase, hosted in Frankfurt (eu-central-1). Sign-in is **email + password** with "Confirm email" off and new sign-ups disabled after the owner's account exists. A 6-digit email code was the first plan, but Supabase needs a custom SMTP sender before it can put codes in its emails, and password sign-in needs no email at all.

**Core loop: "organizes your mind"**
- **Inbox.** A task with no area is in the Inbox, and quick add without `#area` goes there. You sort the Inbox **one card at a time**:
  - choose an area with `1`/`2`/`3`;
  - choose when: Today, Tomorrow, This week (the coming Thursday, or next Thursday from Thursday to Saturday), Pick a date, or No date;
  - or delete the task with `D`.
  An empty Inbox shows a "Clear mind" state.
- **Plan your day.** The first time you open the app each day after 05:00, it asks you to pick **up to 3** tasks. It suggests them in this order: overdue, due today, high priority due within 2 days, then exam sessions. Yesterday's unfinished top 3 appear first, with "Carry over?" checked. You can skip this and pick later.
- **Today** is the home screen. It shows your top 3 large with progress, plus folded "Also due today" and "Overdue" sections.
- **Navigation:** Today, Inbox (with a badge), Upcoming (next 7 days) and Areas. On mobile these are bottom tabs with a floating **+**; on desktop they're in the sidebar. The "All tasks" screen is removed.

**Feel**
- **Warm and soft.** A cream background (`#FAF7F2`) and pastel area colors: lavender for University, apricot for Work and sage for Personal. Headings use a friendly font (Nunito).
- **Small delights.** A "done" animation, a light confetti burst when you clear your top 3, and short encouraging lines. These respect `prefers-reduced-motion`. There's no sound, and dark mode follows the system setting.
- **Streak.** A day counts if at least 1 of that day's top 3 was completed. Friday and Saturday never break the streak.

**Build order**
1. Connect Supabase.
2. Core loop: Inbox, Today and Plan your day.
3. Delights.
4. Courses, exams and the study plan.
5. Upcoming view, weekly review and the Moodle calendar (.ics) import.

**Connections (decided 19 Dec 2026)**
- **Sources:** Moodle deadlines, Gmail (personal and uni), Google Tasks and Google Calendar. Sync is **one way into Plan It** and read-only: Plan It never sends mail or changes anything at the source.
- **Moodle:** the calendar export link (.ics) is read by the server. Items go straight into University with their dates. Syncs on app open (at most every 15 minutes), on "Sync now", and through an optional daily Vercel cron.
- **Google:** a Google Apps Script in each account, running every 15 minutes with read-only scopes, posts to a Supabase function (`ingest_with_key`) with a per-account key. Only the key's hash is stored. We chose this over OAuth because Gmail is a restricted scope, testing-mode tokens expire every 7 days, and the TAU Workspace may block third-party apps.
- **What becomes a task:** starred emails or emails labeled "Plan It", and Google Tasks, go to the Inbox. Calendar events are shown on Today and Upcoming but are not tasks.
- **Source badges:** each imported task shows where it came from (🎓 Moodle, ✉️ Gmail, ✅ Google Tasks) with a link to the original.
- **Updates:** an import updates a task only when the source item itself changed, so your own edits win otherwise.
- **Deletes:** a deleted import is remembered (a tombstone) and never re-imported; Undo clears it.

**Later:** a Hebrew interface, a sound option, a manual dark-mode toggle, and possibly a new name.
