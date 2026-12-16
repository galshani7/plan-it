import { addDays, isValid } from "date-fns";
import { toISODate } from "@/lib/dates";
import type { Area, Priority } from "@/types";

export type QuickAddResult = {
  title: string;
  areaId?: string;
  dueDate?: string;
  dueTime?: string;
  priority?: Priority;
};

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

const PRIORITIES: Record<string, Priority> = {
  "!high": "high", "!h": "high", "!!!": "high",
  "!medium": "medium", "!med": "medium", "!m": "medium", "!!": "medium",
  "!low": "low", "!l": "low",
};

/**
 * Parses e.g. "Submit HW3 #uni tomorrow 23:59 !high"
 *   #area      → area whose name starts with the word (case-insensitive)
 *   !high/!h/!!!, !med/!m/!!, !low/!l
 *   today, tomorrow/tmr, mon..sun (next occurrence), 24/12 or 24/12/2026
 *   14:00 or 9:30
 * Anything not recognised stays in the title.
 */
export function parseQuickAdd(input: string, areas: Area[], now = new Date()): QuickAddResult {
  const result: QuickAddResult = { title: "" };
  const rest: string[] = [];

  for (const token of input.trim().split(/\s+/).filter(Boolean)) {
    const lower = token.toLowerCase();

    if (lower.startsWith("#") && lower.length > 1) {
      const word = lower.slice(1);
      const area = areas.find((a) => a.name.toLowerCase().startsWith(word));
      if (area) {
        result.areaId = area.id;
        continue;
      }
    }

    if (lower in PRIORITIES) {
      result.priority = PRIORITIES[lower];
      continue;
    }

    if (lower === "today") {
      result.dueDate = toISODate(now);
      continue;
    }
    if (lower === "tomorrow" || lower === "tmr") {
      result.dueDate = toISODate(addDays(now, 1));
      continue;
    }

    const wd = WEEKDAYS.findIndex((d) => lower === d.slice(0, 3) || lower === d);
    if (wd !== -1) {
      const diff = (wd - now.getDay() + 7) % 7 || 7; // "friday" on a Friday = next week
      result.dueDate = toISODate(addDays(now, diff));
      continue;
    }

    const dm = lower.match(/^(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2}|\d{4}))?$/);
    if (dm) {
      const day = Number(dm[1]);
      const month = Number(dm[2]) - 1;
      let year = dm[3] ? Number(dm[3].length === 2 ? `20${dm[3]}` : dm[3]) : now.getFullYear();
      let d = new Date(year, month, day);
      if (!dm[3] && toISODate(d) < toISODate(now)) {
        year += 1; // date already passed this year → assume next year
        d = new Date(year, month, day);
      }
      if (isValid(d) && d.getDate() === day && d.getMonth() === month) {
        result.dueDate = toISODate(d);
        continue;
      }
    }

    const tm = lower.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
    if (tm) {
      result.dueTime = `${tm[1].padStart(2, "0")}:${tm[2]}`;
      continue;
    }

    rest.push(token);
  }

  // a time with no date means today
  if (result.dueTime && !result.dueDate) result.dueDate = toISODate(now);

  result.title = rest.join(" ");
  return result;
}
