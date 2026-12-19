/**
 * Moodle calendar export (.ics) → Plan It import items.
 * Pure functions; the fetching happens in the API routes.
 */

export type ImportItem = {
  id: string;
  title: string;
  notes?: string;
  due_date?: string; // yyyy-MM-dd (Israel time)
  due_time?: string; // HH:mm
  url?: string;
  done?: boolean;
};

type IcsEvent = Record<string, { value: string; params: Record<string, string> }>;

const TIME_ZONE = "Asia/Jerusalem";

/** Split an .ics file into VEVENT property maps (handles folded lines). */
export function parseIcs(text: string): IcsEvent[] {
  const lines = text.replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "").split(/\r?\n/);
  const events: IcsEvent[] = [];
  let current: IcsEvent | null = null;
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") current = {};
    else if (line === "END:VEVENT") {
      if (current) events.push(current);
      current = null;
    } else if (current) {
      const colon = line.indexOf(":");
      if (colon < 0) continue;
      const [name, ...paramParts] = line.slice(0, colon).split(";");
      const params = Object.fromEntries(paramParts.map((p) => p.split("=") as [string, string]));
      current[name.toUpperCase()] = { value: unescapeText(line.slice(colon + 1)), params };
    }
  }
  return events;
}

function unescapeText(s: string) {
  return s.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1");
}

/** "20261220T215900Z" / "20261220T235900" (+TZID) / "20261220" → local date + time. */
export function icsDateToLocal(value: string, params: Record<string, string> = {}): { date: string; time?: string } | null {
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, , z] = m;
  if (!h || params.VALUE === "DATE") return { date: `${y}-${mo}-${d}` };
  if (!z) return { date: `${y}-${mo}-${d}`, time: `${h}:${mi}` }; // floating or TZID: take as written
  const utc = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi));
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(utc)
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

// "Quiz 3 opens" is not a deadline; "Quiz 3 closes" / "HW2 is due" are.
const NOT_A_DEADLINE = /(\bopens|\bopen|נפתח|נפתחת|פתיחה)\s*$/i;
const DUE_SUFFIX = /\s+(is due|should be completed|closes|יש להגיש|מועד הגשה|נסגר|נסגרת)\s*$/i;

/** Turn Moodle events into import items. Only today and later; "opens" events are skipped. */
export function moodleItems(ics: string, todayISO: string): ImportItem[] {
  const items: ImportItem[] = [];
  for (const ev of parseIcs(ics)) {
    const uid = ev.UID?.value;
    const summary = ev.SUMMARY?.value?.trim();
    const start = ev.DTSTART ? icsDateToLocal(ev.DTSTART.value, ev.DTSTART.params) : null;
    if (!uid || !summary || !start || start.date < todayISO) continue;
    if (NOT_A_DEADLINE.test(summary)) continue;

    const course = ev.CATEGORIES?.value?.split(",")[0]?.trim();
    const title = summary.replace(DUE_SUFFIX, "");
    const description = ev.DESCRIPTION?.value?.replace(/<[^>]+>/g, " ").replace(/[ \t]+/g, " ").trim();
    items.push({
      id: uid,
      title: course && !title.includes(course) ? `${title} — ${course}` : title,
      notes: description ? description.slice(0, 1000) : undefined,
      due_date: start.date,
      due_time: start.time === "00:00" ? undefined : start.time,
      url: ev.URL?.value,
    });
  }
  return items;
}

/** Only fetch real public https addresses (it's a link you paste, but let's not fetch internal hosts). */
export function isSafeCalendarUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  const host = url.hostname;
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return false;
  if (/^[\d.]+$/.test(host) || host.includes(":")) return false; // raw IPs
  return true;
}

/** Fetch a calendar link with a timeout and size cap. */
export async function fetchIcs(url: string): Promise<string> {
  if (!isSafeCalendarUrl(url)) throw new Error("That doesn't look like a Moodle calendar link (it must start with https://).");
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000), redirect: "follow", cache: "no-store" });
  if (!res.ok) throw new Error(`Moodle answered ${res.status}. The link may have expired: get a new one in Moodle.`);
  const text = await res.text();
  if (text.length > 5_000_000) throw new Error("The Moodle calendar is unexpectedly large.");
  if (!text.includes("BEGIN:VCALENDAR")) throw new Error("That link didn't return a calendar. Copy the full \"calendar URL\" from Moodle.");
  return text;
}

export function israelTodayISO(now = new Date()): string {
  return icsDateToLocal(now.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z")!.date;
}
