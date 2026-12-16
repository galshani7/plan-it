import { addDays, format, parseISO } from "date-fns";
import { compareTasks, daysUntil, dueState, toISODate } from "@/lib/dates";
import type { DailyPlan, Task } from "@/types";

/** The "Plan your day" screen appears on the first visit after this hour. */
export const PLAN_PROMPT_HOUR = 5;

export const todayISO = (now = new Date()) => toISODate(now);

export const isOpen = (t: Task) => t.status !== "done";
export const isInInbox = (t: Task) => !t.areaId && isOpen(t);

export function planFor(plans: DailyPlan[], date: string): DailyPlan | undefined {
  return plans.find((p) => p.date === date);
}

/** Tasks from the most recent earlier plan that are still open: offered as "carry over". */
export function carryOverTasks(tasks: Task[], plans: DailyPlan[], today: string): Task[] {
  const previous = [...plans].reverse().find((p) => p.date < today);
  if (!previous) return [];
  const byId = new Map(tasks.map((t) => [t.id, t]));
  return previous.taskIds.map((id) => byId.get(id)).filter((t): t is Task => !!t && isOpen(t));
}

/**
 * Ranking for "Plan your day" suggestions:
 *   0 overdue · 1 due today · 2 high priority due within 2 days · 3 other high priority · 4 everything else
 * (exam study sessions slot in at 3 once exams exist)
 */
export function suggestionRank(t: Task, now = new Date()): number {
  const state = dueState(t, now);
  if (state === "overdue") return 0;
  if (state === "today") return 1;
  const days = daysUntil(t, now);
  if (t.priority === "high" && days !== null && days <= 2) return 2;
  if (t.priority === "high" || t.examId) return 3;
  return 4;
}

export function suggestTasks(tasks: Task[], exclude: Set<string>, now = new Date()): Task[] {
  return tasks
    .filter((t) => isOpen(t) && t.areaId && !exclude.has(t.id))
    .sort((a, b) => suggestionRank(a, now) - suggestionRank(b, now) || compareTasks(a, b));
}

/** "This week" in Inbox triage: the coming Thursday (Israeli week); from Thursday on, next week's Thursday. */
export function thisWeekTarget(now = new Date()): { date: string; label: string } {
  const day = now.getDay(); // 0 = Sunday
  const nextWeek = day >= 4;
  const offset = nextWeek ? 4 - day + 7 : 4 - day;
  const d = addDays(now, offset);
  return { date: toISODate(d), label: `${nextWeek ? "Next week" : "This week"} · ${format(d, "EEE d/M")}` };
}

/**
 * Streak: consecutive days on which at least one of that day's top 3 was completed (on that day).
 * Friday and Saturday never break it (they still add when something was done), and today
 * doesn't break it while it's still in progress.
 */
export function computeStreak(tasks: Task[], plans: DailyPlan[], now = new Date()): number {
  const completedOn = new Map<string, string>(); // task id → local date it was completed
  for (const t of tasks) if (t.completedAt) completedOn.set(t.id, toISODate(parseISO(t.completedAt)));
  const planByDate = new Map(plans.map((p) => [p.date, p]));

  let streak = 0;
  for (let i = 0; i < 400; i++) {
    const d = addDays(now, -i);
    const iso = toISODate(d);
    const plan = planByDate.get(iso);
    const counted = !!plan?.taskIds.some((id) => completedOn.get(id) === iso);
    if (counted) {
      streak++;
      continue;
    }
    const weekend = d.getDay() === 5 || d.getDay() === 6;
    if (i === 0 || weekend) continue;
    break;
  }
  return streak;
}

export function greeting(now = new Date()): string {
  const h = now.getHours();
  if (h < 5) return "Still up?";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  if (h < 21) return "Good evening";
  return "Good night";
}
