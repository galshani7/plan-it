"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import { Check, ChevronDown, RotateCcw } from "lucide-react";
import { TaskMeta } from "@/components/TaskItem";
import { carryOverTasks, greeting, suggestTasks } from "@/lib/planning";
import type { Area, DailyPlan, Task } from "@/types";

const MAX = 3;

/** Morning ritual: pick up to 3 tasks for today. Yesterday's unfinished picks come first, pre-checked. */
export function PlanDay({
  tasks,
  plans,
  areas,
  today,
  current,
  onSave,
  onSkip,
}: {
  tasks: Task[];
  plans: DailyPlan[];
  areas: Area[];
  today: string;
  current?: DailyPlan; // editing an existing plan
  onSave: (ids: string[]) => void;
  onSkip: () => void;
}) {
  const carry = useMemo(() => (current ? [] : carryOverTasks(tasks, plans, today)), [current, tasks, plans, today]);
  const [picked, setPicked] = useState<string[]>(() =>
    current ? current.taskIds.filter((id) => tasks.some((t) => t.id === id && t.status !== "done")) : carry.slice(0, MAX).map((t) => t.id),
  );
  const [showAll, setShowAll] = useState(false);

  const suggestions = useMemo(() => suggestTasks(tasks, new Set(carry.map((t) => t.id))), [tasks, carry]);
  const visible = showAll ? suggestions : suggestions.slice(0, 6);
  const areaById = Object.fromEntries(areas.map((a) => [a.id, a]));

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < MAX ? [...p, id] : p));

  const renderOption = (task: Task) => {
    const on = picked.includes(task.id);
    const index = picked.indexOf(task.id);
    const disabled = !on && picked.length >= MAX;
    return (
      <li key={task.id}>
        <button
          onClick={() => toggle(task.id)}
          disabled={disabled}
          aria-pressed={on}
          className={`flex w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition ${
            on
              ? "border-violet-300 bg-violet-50 dark:border-violet-700 dark:bg-violet-950/40"
              : "border-stone-200/70 bg-white hover:border-stone-300 disabled:opacity-40 dark:border-stone-800 dark:bg-stone-900"
          }`}
        >
          <span
            className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
              on ? "bg-violet-500 text-white motion-safe:animate-pop" : "border-2 border-stone-300 dark:border-stone-600"
            }`}
          >
            {on ? index + 1 : ""}
          </span>
          <span className="min-w-0 flex-1">
            <span dir="auto" className="block text-sm">{task.title}</span>
            <span className="mt-1 block">
              <TaskMeta task={task} area={task.areaId ? areaById[task.areaId] : undefined} showArea />
            </span>
          </span>
        </button>
      </li>
    );
  };

  const nothingToPick = carry.length === 0 && suggestions.length === 0;

  return (
    <section className="motion-safe:animate-fade-up space-y-6" aria-labelledby="plan-title">
      <header>
        <p className="text-sm text-stone-500">{greeting()} · {format(new Date(), "EEEE d/M")}</p>
        <h1 id="plan-title" className="mt-1 font-heading text-3xl font-extrabold tracking-tight">
          {current ? "Change today's plan" : "Plan your day"}
        </h1>
        <p className="mt-1 text-stone-500">Pick up to 3 things that would make today a good day.</p>
      </header>

      <div className="flex gap-2" aria-label={`${picked.length} of ${MAX} picked`}>
        {Array.from({ length: MAX }, (_, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full transition ${i < picked.length ? "bg-violet-400" : "bg-stone-200 dark:bg-stone-800"}`} />
        ))}
      </div>

      {nothingToPick && (
        <p className="rounded-2xl border border-dashed border-stone-300 px-4 py-8 text-center text-sm text-stone-500 dark:border-stone-700">
          Nothing to pick yet. Add a few tasks first (or sort your Inbox), then come back.
        </p>
      )}

      {carry.length > 0 && (
        <div>
          <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-stone-600 dark:text-stone-300">
            <RotateCcw className="size-4" aria-hidden /> Carry over from last time?
          </h2>
          <ul className="space-y-2">{carry.map(renderOption)}</ul>
        </div>
      )}

      {suggestions.length > 0 && (
        <div>
          <h2 className="mb-2 text-sm font-semibold text-stone-600 dark:text-stone-300">Suggested</h2>
          <ul className="space-y-2">{visible.map(renderOption)}</ul>
          {suggestions.length > visible.length && (
            <button onClick={() => setShowAll(true)} className="mt-2 inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-800 dark:hover:text-stone-200">
              <ChevronDown className="size-4" aria-hidden /> Show all {suggestions.length} tasks
            </button>
          )}
        </div>
      )}

      <div className="sticky bottom-20 flex items-center gap-3 rounded-2xl bg-[var(--background)]/90 py-2 backdrop-blur md:bottom-4">
        <button
          onClick={() => onSave(picked)}
          disabled={picked.length === 0}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-stone-900 px-5 py-3 font-medium text-stone-50 transition hover:bg-stone-700 disabled:opacity-30 sm:flex-none dark:bg-stone-100 dark:text-stone-900"
        >
          <Check className="size-4" aria-hidden />
          {current ? "Save plan" : "Start my day"}
        </button>
        <button onClick={onSkip} className="rounded-2xl px-4 py-3 text-sm text-stone-500 hover:text-stone-800 dark:hover:text-stone-200">
          {current ? "Cancel" : "Skip for now"}
        </button>
      </div>
    </section>
  );
}
