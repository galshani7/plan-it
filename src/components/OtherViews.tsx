"use client";

import { useState } from "react";
import { addDays, format } from "date-fns";
import { ChevronRight } from "lucide-react";
import { useData } from "@/lib/data";
import { compareTasks, toISODate } from "@/lib/dates";
import { isOpen } from "@/lib/planning";
import { AreaIcon } from "@/components/AreaIcon";
import { TaskList } from "@/components/TaskItem";
import { EventList } from "@/components/Source";

/** Next 7 days, one group per day. */
export function UpcomingView() {
  const { tasks, areas, events } = useData();
  const now = new Date();
  const days = Array.from({ length: 7 }, (_, i) => addDays(now, i));
  const open = tasks.filter((t) => isOpen(t) && t.dueDate).sort(compareTasks);
  const lastDay = toISODate(days[6]);
  const later = open.filter((t) => t.dueDate! > lastDay);

  return (
    <div className="space-y-7">
      <header>
        <h1 className="font-heading text-3xl font-extrabold tracking-tight">Upcoming</h1>
        <p className="mt-1 text-stone-500">The next 7 days, at a glance.</p>
      </header>
      {days.map((d, i) => {
        const iso = toISODate(d);
        const items = open.filter((t) => t.dueDate === iso);
        const dayEvents = events.filter((e) => e.date === iso);
        const label = i === 0 ? "Today" : i === 1 ? "Tomorrow" : format(d, "EEEE");
        return (
          <section key={iso} aria-label={`${label} ${format(d, "d/M")}`}>
            <h2 className="mb-2 flex items-baseline gap-2">
              <span className="font-heading text-base font-bold">{label}</span>
              <span className="text-xs text-stone-400">{format(d, "d/M")}</span>
              {(d.getDay() === 5 || d.getDay() === 6) && <span className="text-xs text-stone-400">· weekend</span>}
            </h2>
            {dayEvents.length > 0 && (
              <div className={items.length ? "mb-2" : ""}><EventList events={dayEvents} /></div>
            )}
            {items.length ? (
              <TaskList tasks={items} areas={areas} />
            ) : dayEvents.length ? null : (
              <p className="rounded-2xl border border-dashed border-stone-200 px-4 py-3 text-sm text-stone-400 dark:border-stone-800">Free</p>
            )}
          </section>
        );
      })}
      {later.length > 0 && (
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-stone-600 select-none dark:text-stone-300">
            <ChevronRight className="size-4 transition group-open:rotate-90" aria-hidden /> Later <span className="text-stone-400">{later.length}</span>
          </summary>
          <div className="mt-3"><TaskList tasks={later} areas={areas} /></div>
        </details>
      )}
    </div>
  );
}

/** University / Work / Personal, one at a time. */
export function AreasView() {
  const { tasks, areas } = useData();
  const sortedAreas = [...areas].sort((a, b) => a.order - b.order);
  const [activeId, setActiveId] = useState(sortedAreas[0]?.id);
  const active = sortedAreas.find((a) => a.id === activeId) ?? sortedAreas[0];
  if (!active) return null;

  const inArea = tasks.filter((t) => t.areaId === active.id);
  const open = inArea.filter(isOpen).sort(compareTasks);
  const done = inArea
    .filter((t) => !isOpen(t))
    .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-3xl font-extrabold tracking-tight">Areas</h1>
      <div role="tablist" aria-label="Areas" className="flex gap-2 overflow-x-auto">
        {sortedAreas.map((a) => {
          const selected = a.id === active.id;
          const count = tasks.filter((t) => t.areaId === a.id && isOpen(t)).length;
          return (
            <button
              key={a.id}
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveId(a.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-2xl px-4 py-2 text-sm font-medium transition ${
                selected ? "text-white shadow-sm" : "bg-white text-stone-600 hover:bg-stone-50 dark:bg-stone-900 dark:text-stone-300"
              }`}
              style={selected ? { backgroundColor: a.color } : undefined}
            >
              <AreaIcon icon={a.icon} className="size-4" />
              {a.name}
              <span className={selected ? "text-white/80" : "text-stone-400"}>{count}</span>
            </button>
          );
        })}
      </div>

      <div role="tabpanel" aria-label={active.name} className="space-y-6">
        {open.length ? (
          <TaskList tasks={open} areas={areas} showArea={false} />
        ) : (
          <p className="rounded-2xl border border-dashed border-stone-300 px-6 py-10 text-center text-sm text-stone-500 dark:border-stone-700">
            Nothing open in {active.name}. Add one with <code>#{active.name.toLowerCase().slice(0, 4)}</code>.
          </p>
        )}
        {done.length > 0 && (
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-stone-500 select-none">
              <ChevronRight className="size-4 transition group-open:rotate-90" aria-hidden /> Completed <span className="text-stone-400">{done.length}</span>
            </summary>
            <div className="mt-3"><TaskList tasks={done} areas={areas} showArea={false} /></div>
          </details>
        )}
      </div>
    </div>
  );
}
