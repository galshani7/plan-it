"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import { ChevronRight, Pencil, Sparkles } from "lucide-react";
import { markPlanSkipped, setDayPlan, useData, wasPlanSkipped } from "@/lib/data";
import { dueState } from "@/lib/dates";
import { allDoneLine, celebrate, morningLine, progressLine } from "@/lib/delight";
import { PLAN_PROMPT_HOUR, computeStreak, greeting, isOpen, planFor, todayISO } from "@/lib/planning";
import { useEditTask } from "@/components/AppShell";
import { CheckButton, TaskList, TaskMeta } from "@/components/TaskItem";
import { PlanDay } from "@/components/today/PlanDay";
import { EventList, EventsHeading } from "@/components/Source";
import type { Area, Task } from "@/types";

export function TodayView() {
  const { tasks, plans, areas, events } = useData();
  const today = todayISO();
  const plan = planFor(plans, today);
  const [mode, setMode] = useState<"auto" | "planning" | "view">("auto");
  const [skipped, setSkipped] = useState(() => wasPlanSkipped(today));

  const showPlanner =
    mode === "planning" || (mode === "auto" && !plan && new Date().getHours() >= PLAN_PROMPT_HOUR && !skipped);

  const byId = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const areaById = useMemo(() => Object.fromEntries(areas.map((a) => [a.id, a])), [areas]);
  const focus = (plan?.taskIds ?? []).map((id) => byId.get(id)).filter((t): t is Task => !!t);
  const doneCount = focus.filter((t) => t.status === "done").length;
  const allDone = focus.length > 0 && doneCount === focus.length;
  const streak = useMemo(() => computeStreak(tasks, plans), [tasks, plans]);

  const inPlan = new Set(plan?.taskIds ?? []);
  const rest = tasks.filter((t) => isOpen(t) && t.areaId && !inPlan.has(t.id));
  const overdue = rest.filter((t) => dueState(t) === "overdue");
  const dueToday = rest.filter((t) => dueState(t) === "today");
  const todaysEvents = events.filter((e) => e.date === today);

  // confetti when the last of the top 3 gets checked (not on page load)
  const prevDone = useRef(doneCount);
  useEffect(() => {
    if (allDone && prevDone.current < focus.length) celebrate();
    prevDone.current = doneCount;
  }, [allDone, doneCount, focus.length]);

  if (showPlanner) {
    return (
      <PlanDay
        tasks={tasks}
        plans={plans}
        areas={areas}
        today={today}
        current={mode === "planning" ? plan : undefined}
        onSave={(ids) => {
          setDayPlan(today, ids);
          setMode("view");
        }}
        onSkip={() => {
          if (!plan) {
            markPlanSkipped(today);
            setSkipped(true);
          }
          setMode("view");
        }}
      />
    );
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-stone-500">{format(new Date(), "EEEE d/M")}</p>
          <h1 className="font-heading text-3xl font-extrabold tracking-tight">{greeting()}</h1>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-sm font-medium ${
            streak > 0 ? "bg-[#E0894F]/15 text-[#B5612A] dark:text-orange-300" : "bg-stone-100 text-stone-500 dark:bg-stone-800"
          }`}
          title="Days in a row you finished at least one of your top 3 (Fri & Sat never break it)"
        >
          {streak > 0 ? `🔥 ${streak} day${streak === 1 ? "" : "s"}` : "🌱 Start a streak today"}
        </span>
      </header>

      {focus.length > 0 ? (
        <section aria-labelledby="focus-title" className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 id="focus-title" className="font-heading text-lg font-bold">Today&apos;s top {focus.length}</h2>
            <button onClick={() => setMode("planning")} className="inline-flex items-center gap-1 text-xs text-stone-500 hover:text-stone-800 dark:hover:text-stone-200">
              <Pencil className="size-3" aria-hidden /> Change
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800" role="progressbar" aria-valuemin={0} aria-valuemax={focus.length} aria-valuenow={doneCount} aria-label="Top tasks done">
              <div className="h-full rounded-full bg-[#5E9A78] transition-all duration-700" style={{ width: `${(doneCount / focus.length) * 100}%` }} />
            </div>
            <span className="text-sm font-medium tabular-nums text-stone-500">{doneCount}/{focus.length}</span>
          </div>

          <ol className="space-y-3">
            {focus.map((t, i) => (
              <FocusCard key={t.id} task={t} index={i} area={t.areaId ? areaById[t.areaId] : undefined} />
            ))}
          </ol>

          <p className="motion-safe:animate-fade-up px-1 text-sm text-stone-500" key={allDone ? "done" : doneCount}>
            {allDone ? allDoneLine(today) : progressLine(doneCount, focus.length)}
          </p>
        </section>
      ) : (
        <section className="rounded-3xl border border-stone-200/70 bg-white p-6 text-center dark:border-stone-800 dark:bg-stone-900">
          <Sparkles className="mx-auto size-6 text-violet-400" aria-hidden />
          <p className="mt-2 font-heading text-lg font-bold">{morningLine(today)}</p>
          <p className="mt-1 text-sm text-stone-500">You haven&apos;t picked your top 3 yet.</p>
          <button
            onClick={() => setMode("planning")}
            className="mt-4 rounded-2xl bg-stone-900 px-5 py-2.5 text-sm font-medium text-stone-50 hover:bg-stone-700 dark:bg-stone-100 dark:text-stone-900"
          >
            Plan your day
          </button>
        </section>
      )}

      {todaysEvents.length > 0 && (
        <section aria-label="Today's calendar">
          <EventsHeading>On your calendar</EventsHeading>
          <EventList events={todaysEvents} />
        </section>
      )}

      <Fold title="Overdue" tone="red" tasks={overdue} areas={areas} />
      <Fold title="Also due today" tone="orange" tasks={dueToday} areas={areas} />
    </div>
  );
}

function FocusCard({ task, index, area }: { task: Task; index: number; area?: Area }) {
  const openEdit = useEditTask();
  const finished = task.status === "done";

  return (
    <li
      className={`flex items-center gap-4 rounded-3xl border bg-white p-4 shadow-sm transition-all duration-500 sm:p-5 dark:bg-stone-900 ${
        finished ? "border-[#5E9A78]/40 bg-[#5E9A78]/5 shadow-none dark:bg-[#5E9A78]/10" : "border-stone-200/70 dark:border-stone-800"
      }`}
      style={!finished && area ? { borderLeft: `4px solid ${area.color}` } : undefined}
    >
      <span className="font-heading text-2xl font-extrabold text-stone-300 tabular-nums dark:text-stone-600" aria-hidden>
        {index + 1}
      </span>
      <button onClick={() => openEdit(task.id)} className="min-w-0 flex-1 text-left">
        <p dir="auto" className={`text-base font-medium transition sm:text-lg ${finished ? "text-stone-400 line-through" : ""}`}>{task.title}</p>
        <div className="mt-1">
          <TaskMeta task={task} area={area} showArea />
        </div>
      </button>
      <CheckButton task={task} size="lg" />
    </li>
  );
}

function Fold({ title, tone, tasks, areas }: { title: string; tone: "red" | "orange"; tasks: Task[]; areas: Area[] }) {
  if (tasks.length === 0) return null;
  const color = tone === "red" ? "text-red-600 dark:text-red-400" : "text-[#C96A2B] dark:text-orange-300";
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-stone-600 select-none dark:text-stone-300">
        <ChevronRight className="size-4 transition group-open:rotate-90" aria-hidden />
        {title}
        <span className={`ml-1 ${color}`}>{tasks.length}</span>
      </summary>
      <div className="mt-3">
        <TaskList tasks={tasks} areas={areas} />
      </div>
    </details>
  );
}
