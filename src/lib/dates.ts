import { differenceInCalendarDays, format, isValid, parse } from "date-fns";
import type { Priority, Task } from "@/types";

export function toISODate(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

export function parseISODate(s: string): Date {
  return parse(s, "yyyy-MM-dd", new Date());
}

export type DueState = "overdue" | "today" | "soon" | "later" | "none";

/** Days from today until the due date (negative = overdue). */
export function daysUntil(task: Pick<Task, "dueDate">, now = new Date()): number | null {
  if (!task.dueDate) return null;
  const d = parseISODate(task.dueDate);
  return isValid(d) ? differenceInCalendarDays(d, now) : null;
}

export function dueState(task: Pick<Task, "dueDate" | "dueTime">, now = new Date()): DueState {
  const days = daysUntil(task, now);
  if (days === null) return "none";
  if (days < 0) return "overdue";
  if (days === 0) {
    if (task.dueTime && task.dueTime < format(now, "HH:mm")) return "overdue";
    return "today";
  }
  if (days <= 3) return "soon";
  return "later";
}

export function dueLabel(task: Pick<Task, "dueDate" | "dueTime">, now = new Date()): string {
  const days = daysUntil(task, now);
  if (days === null || !task.dueDate) return "";
  const time = task.dueTime ? ` ${task.dueTime}` : "";
  if (days === 0) return `Today${time}`;
  if (days === 1) return `Tomorrow${time}`;
  if (days === -1) return `Yesterday${time}`;
  if (days < 0) return `${-days} days ago`;
  const d = parseISODate(task.dueDate);
  if (days < 7) return `${format(d, "EEEE")}${time}`;
  return `${format(d, "d MMM")}${time}`;
}

const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

/** Open tasks: earliest due first (no date last), then priority, then oldest. */
export function compareTasks(a: Task, b: Task): number {
  const ad = a.dueDate ? `${a.dueDate}T${a.dueTime ?? "23:59"}` : "9999";
  const bd = b.dueDate ? `${b.dueDate}T${b.dueTime ?? "23:59"}` : "9999";
  if (ad !== bd) return ad < bd ? -1 : 1;
  const p = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  if (p !== 0) return p;
  return a.createdAt.localeCompare(b.createdAt);
}
