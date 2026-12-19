"use client";

import { useEffect, useState } from "react";
import { addDays, formatDistanceToNow, parseISO } from "date-fns";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { deleteTask, restoreTask, updateTask, useData } from "@/lib/data";
import { dueLabel, toISODate } from "@/lib/dates";
import { isInInbox, thisWeekTarget } from "@/lib/planning";
import { AreaIcon } from "@/components/AreaIcon";
import { useEditTask } from "@/components/AppShell";
import { SourceBadge, SourceLink } from "@/components/Source";
import type { Area, Task } from "@/types";

export function InboxView() {
  const { tasks, areas } = useData();
  const inbox = tasks.filter(isInInbox).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const [sorted, setSorted] = useState(0);
  const [undo, setUndo] = useState<Task | null>(null);

  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 6000);
    return () => clearTimeout(t);
  }, [undo]);

  const current = inbox[0];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-heading text-3xl font-extrabold tracking-tight">Inbox</h1>
        <p className="mt-1 text-stone-500">
          {inbox.length > 0 ? `${inbox.length} thing${inbox.length === 1 ? "" : "s"} to sort. One at a time.` : "Everything you capture lands here first."}
        </p>
      </header>

      {current ? (
        <>
          <TriageCard
            key={current.id}
            task={current}
            areas={areas}
            onSorted={() => setSorted((n) => n + 1)}
            onDeleted={(t) => setUndo(t)}
          />
          {inbox.length > 1 && (
            <ul className="space-y-1.5 px-2" aria-label="Next in inbox">
              {inbox.slice(1, 4).map((t, i) => (
                <li key={t.id} dir="auto" className="truncate text-sm text-stone-400" style={{ opacity: 1 - i * 0.25 }}>
                  {t.title}
                </li>
              ))}
              {inbox.length > 4 && <li className="text-xs text-stone-400">+{inbox.length - 4} more</li>}
            </ul>
          )}
        </>
      ) : (
        <div className="motion-safe:animate-fade-up rounded-3xl border border-stone-200/70 bg-white px-6 py-14 text-center dark:border-stone-800 dark:bg-stone-900">
          <p className="text-5xl" aria-hidden>🌿</p>
          <p className="mt-4 font-heading text-2xl font-extrabold">Clear mind.</p>
          <p className="mt-1 text-stone-500">
            {sorted > 0 ? `You sorted ${sorted} thing${sorted === 1 ? "" : "s"}. Everything has a place now.` : "Nothing waiting to be sorted."}
          </p>
          <p className="mt-6 text-xs text-stone-400">Got something on your mind? Type it above. Sort it later.</p>
        </div>
      )}

      {undo && (
        <div role="status" className="fixed inset-x-0 bottom-24 z-30 mx-auto flex w-fit items-center gap-3 rounded-2xl bg-stone-900 px-4 py-2.5 text-sm text-stone-50 shadow-lg md:bottom-8 dark:bg-stone-100 dark:text-stone-900">
          Deleted &ldquo;{undo.title}&rdquo;
          <button
            onClick={() => {
              restoreTask(undo);
              setUndo(null);
            }}
            className="font-semibold text-violet-300 hover:underline dark:text-violet-600"
          >
            Undo
          </button>
        </div>
      )}
    </div>
  );
}

type When = { key: string; label: string; date?: string | "keep" | "pick" };

function TriageCard({
  task,
  areas,
  onSorted,
  onDeleted,
}: {
  task: Task;
  areas: Area[];
  onSorted: () => void;
  onDeleted: (t: Task) => void;
}) {
  const openEdit = useEditTask();
  const [area, setArea] = useState<Area | null>(null);
  const [picking, setPicking] = useState(false);
  const now = new Date();
  const week = thisWeekTarget(now);

  const whens: When[] = [
    ...(task.dueDate ? [{ key: "Enter", label: `Keep: ${dueLabel(task)}`, date: "keep" as const }] : []),
    { key: "T", label: "Today", date: toISODate(now) },
    { key: "M", label: "Tomorrow", date: toISODate(addDays(now, 1)) },
    { key: "W", label: week.label, date: week.date },
    { key: "P", label: "Pick a date", date: "pick" },
    { key: "N", label: "No date", date: undefined },
  ];

  function commit(chosenArea: Area, date: string | undefined | "keep") {
    if (date === "keep") updateTask(task.id, { areaId: chosenArea.id });
    else updateTask(task.id, { areaId: chosenArea.id, dueDate: date, dueTime: undefined });
    onSorted();
  }

  function choose(w: When) {
    if (!area) return;
    if (w.date === "pick") setPicking(true);
    else commit(area, w.date);
  }

  function remove() {
    deleteTask(task.id);
    onDeleted(task);
  }

  // keyboard: 1/2/3 area · T/M/W/P/N/Enter when · D delete · Esc back
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || target.closest("input, textarea, select, dialog")) return;
      const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
      if (k === "D") return void (e.preventDefault(), remove());
      if (!area) {
        const n = Number(k);
        if (n >= 1 && n <= areas.length) {
          e.preventDefault();
          setArea(areas[n - 1]);
        }
        return;
      }
      if (k === "Escape") return void (setArea(null), setPicking(false));
      const w = whens.find((x) => x.key === k);
      if (w) {
        e.preventDefault();
        choose(w);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const chip =
    "inline-flex items-center gap-2 rounded-2xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm font-medium transition hover:-translate-y-0.5 hover:shadow-sm active:translate-y-0 dark:border-stone-700 dark:bg-stone-900";
  const kbd = "hidden rounded-md border border-stone-200 px-1.5 text-[10px] font-normal text-stone-400 sm:inline dark:border-stone-700";

  return (
    <article className="motion-safe:animate-fade-up rounded-3xl border border-stone-200/70 bg-white p-5 shadow-sm sm:p-7 dark:border-stone-800 dark:bg-stone-900">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p dir="auto" className="font-heading text-xl font-bold sm:text-2xl">{task.title}</p>
          <p className="mt-1 flex flex-wrap gap-x-1.5 text-xs text-stone-400">
            {task.source ? <SourceBadge task={task} /> : "captured"}
            <span>{formatDistanceToNow(parseISO(task.createdAt), { addSuffix: true })}</span>
            {task.dueDate && <span>· due {dueLabel(task)}</span>}
          </p>
          {task.notes && task.source === "gmail" && (
            <p dir="auto" className="mt-3 line-clamp-3 text-sm whitespace-pre-line text-stone-500">{task.notes}</p>
          )}
        </div>
        <SourceLink task={task} compact />
        <button onClick={() => openEdit(task.id)} aria-label="Edit details" className="rounded-xl p-2 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800">
          <Pencil className="size-4" aria-hidden />
        </button>
      </div>

      {!area ? (
        <div className="mt-6">
          <p className="mb-3 text-sm font-semibold text-stone-600 dark:text-stone-300">Where does it belong?</p>
          <div className="flex flex-wrap gap-2">
            {areas.map((a, i) => (
              <button key={a.id} onClick={() => setArea(a)} className={chip} style={{ color: a.color }}>
                <AreaIcon icon={a.icon} className="size-4" />
                {a.name}
                <kbd className={kbd}>{i + 1}</kbd>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-6">
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-stone-600 dark:text-stone-300">
            <button onClick={() => { setArea(null); setPicking(false); }} aria-label="Back to areas" className="rounded-lg p-1 hover:bg-stone-100 dark:hover:bg-stone-800">
              <ArrowLeft className="size-4" aria-hidden />
            </button>
            <span style={{ color: area.color }} className="inline-flex items-center gap-1">
              <AreaIcon icon={area.icon} className="size-4" /> {area.name}
            </span>
            · When?
          </p>
          {picking ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const value = new FormData(e.currentTarget).get("date") as string;
                if (value) commit(area, value);
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <label htmlFor="triage-date" className="sr-only">Due date</label>
              <input id="triage-date" name="date" type="date" required autoFocus defaultValue={task.dueDate} className="rounded-2xl border border-stone-200 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-950" />
              <button type="submit" className="rounded-2xl bg-stone-900 px-4 py-2 text-sm font-medium text-stone-50 dark:bg-stone-100 dark:text-stone-900">Save</button>
              <button type="button" onClick={() => setPicking(false)} className="px-2 text-sm text-stone-500">Back</button>
            </form>
          ) : (
            <div className="flex flex-wrap gap-2">
              {whens.map((w) => (
                <button key={w.key} onClick={() => choose(w)} className={chip}>
                  {w.label}
                  <kbd className={kbd}>{w.key === "Enter" ? "↵" : w.key}</kbd>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="mt-6 flex justify-end border-t border-stone-100 pt-4 dark:border-stone-800">
        <button onClick={remove} className="inline-flex items-center gap-1.5 rounded-xl px-2 py-1 text-sm text-stone-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950">
          <Trash2 className="size-4" aria-hidden /> Not needed
          <kbd className={kbd}>D</kbd>
        </button>
      </div>
    </article>
  );
}
