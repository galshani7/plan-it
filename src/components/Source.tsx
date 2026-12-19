import { CalendarClock, ExternalLink, MapPin } from "lucide-react";
import type { CalEvent, Task, TaskSource } from "@/types";

const SOURCES: Record<TaskSource, { emoji: string; name: string; open: string }> = {
  moodle: { emoji: "🎓", name: "Moodle", open: "Open in Moodle" },
  gmail: { emoji: "✉️", name: "Gmail", open: "Open the email" },
  gtasks: { emoji: "✅", name: "Google Tasks", open: "Open in Google Tasks" },
};

/** Small "✉️ Gmail · Uni" label for imported tasks. */
export function SourceBadge({ task }: { task: Task }) {
  if (!task.source) return null;
  const s = SOURCES[task.source];
  const account = task.source !== "moodle" && task.sourceAccount ? ` · ${task.sourceAccount}` : "";
  return (
    <span className="inline-flex items-center gap-1" title={`Imported from ${s.name}${account}`}>
      <span aria-hidden>{s.emoji}</span> {s.name}{account}
    </span>
  );
}

/** Link back to the original email / assignment / task. */
export function SourceLink({ task, compact = false }: { task: Task; compact?: boolean }) {
  if (!task.source || !task.sourceUrl) return null;
  const s = SOURCES[task.source];
  return (
    <a
      href={task.sourceUrl}
      target="_blank"
      rel="noreferrer noopener"
      aria-label={compact ? `${s.open}: ${task.title}` : undefined}
      title={s.open}
      className={
        compact
          ? "rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800 dark:hover:text-stone-200"
          : "inline-flex items-center gap-1.5 text-sm font-medium text-violet-600 hover:underline dark:text-violet-400"
      }
    >
      {!compact && s.open}
      <ExternalLink className={compact ? "size-4" : "size-3.5"} aria-hidden />
    </a>
  );
}

/** Calendar events for a day: time, title, place. */
export function EventList({ events }: { events: CalEvent[] }) {
  if (!events.length) return null;
  return (
    <ul className="space-y-1.5">
      {events.map((e) => {
        const time = e.startTime ? `${e.startTime}${e.endTime ? `–${e.endTime}` : ""}` : "All day";
        const body = (
          <>
            <span className="w-24 shrink-0 text-xs font-medium tabular-nums text-stone-500">{time}</span>
            <span dir="auto" className="min-w-0 flex-1 truncate">{e.title}</span>
            {e.location && (
              <span className="hidden max-w-40 items-center gap-1 truncate text-xs text-stone-400 sm:inline-flex">
                <MapPin className="size-3 shrink-0" aria-hidden /> {e.location}
              </span>
            )}
          </>
        );
        const cls = "flex items-center gap-3 rounded-xl border-l-4 border-sky-300 bg-sky-50/70 px-3 py-2 text-sm dark:border-sky-700 dark:bg-sky-950/40";
        return (
          <li key={e.id}>
            {e.url ? (
              <a href={e.url} target="_blank" rel="noreferrer noopener" className={`${cls} hover:bg-sky-100/70 dark:hover:bg-sky-900/40`}>{body}</a>
            ) : (
              <div className={cls}>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function EventsHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-2 flex items-center gap-1.5 font-heading text-base font-bold">
      <CalendarClock className="size-4 text-sky-500" aria-hidden /> {children}
    </h2>
  );
}
