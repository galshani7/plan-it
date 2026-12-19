"use client";

import { useState } from "react";
import { CalendarDays, Check, Flag, Inbox } from "lucide-react";
import { toggleTask } from "@/lib/data";
import { dueLabel, dueState, type DueState } from "@/lib/dates";
import { AreaIcon } from "@/components/AreaIcon";
import { useEditTask } from "@/components/AppShell";
import { SourceBadge, SourceLink } from "@/components/Source";
import type { Area, Task } from "@/types";

const DUE_STYLES: Record<DueState, string> = {
  overdue: "text-red-600 dark:text-red-400 font-medium",
  today: "text-[#C96A2B] dark:text-orange-300 font-medium",
  soon: "text-stone-600 dark:text-stone-300",
  later: "text-stone-500",
  none: "",
};

const PRIORITY_STYLES = { high: "text-red-500", medium: "text-amber-500", low: "text-stone-400" } as const;

/** How long the "done" animation plays before the task actually moves. */
export const DONE_ANIMATION_MS = 520;

/** Round checkbox with a little pop; calls onDone after the animation. */
export function CheckButton({ task, size = "md", onDone }: { task: Task; size?: "md" | "lg"; onDone?: () => void }) {
  const done = task.status === "done";
  const [popping, setPopping] = useState(false);
  const dim = size === "lg" ? "size-7" : "size-5";

  function click() {
    if (done) {
      setPopping(false);
      toggleTask(task.id);
      return;
    }
    setPopping(true);
    onDone?.();
    setTimeout(() => toggleTask(task.id), DONE_ANIMATION_MS);
  }

  const checked = done || popping;
  return (
    <button
      onClick={click}
      aria-label={done ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`}
      className={`flex ${dim} shrink-0 items-center justify-center rounded-full border-2 transition ${
        checked ? "border-[#5E9A78] bg-[#5E9A78] text-white motion-safe:animate-pop" : "border-stone-300 hover:border-[#5E9A78] hover:bg-[#5E9A78]/10 dark:border-stone-600"
      }`}
    >
      {checked && <Check className={size === "lg" ? "size-4" : "size-3"} strokeWidth={3} aria-hidden />}
    </button>
  );
}

export function TaskMeta({ task, area, showArea }: { task: Task; area?: Area; showArea: boolean }) {
  const done = task.status === "done";
  const state = done ? "none" : dueState(task);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500">
      {showArea &&
        (area ? (
          <span className="inline-flex items-center gap-1 font-medium" style={{ color: area.color }}>
            <AreaIcon icon={area.icon} className="size-3" /> {area.name}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1"><Inbox className="size-3" aria-hidden /> Inbox</span>
        ))}
      {task.dueDate && (
        <span className={`inline-flex items-center gap-1 ${DUE_STYLES[state]}`}>
          <CalendarDays className="size-3" aria-hidden />
          {dueLabel(task)}
          {state === "overdue" && <span className="sr-only">(overdue)</span>}
        </span>
      )}
      {task.priority !== "medium" && !done && (
        <span className={`inline-flex items-center gap-1 ${PRIORITY_STYLES[task.priority]}`}>
          <Flag className="size-3" aria-hidden /> {task.priority}
        </span>
      )}
      {task.status === "in_progress" && <span className="text-violet-500">in progress</span>}
      <SourceBadge task={task} />
    </div>
  );
}

export function TaskItem({ task, area, showArea = true }: { task: Task; area?: Area; showArea?: boolean }) {
  const openEdit = useEditTask();
  const [leaving, setLeaving] = useState(false);
  const done = task.status === "done";

  return (
    <li
      className={`flex items-start gap-3 rounded-2xl border border-stone-200/70 bg-white px-3.5 py-3 transition hover:shadow-sm dark:border-stone-800 dark:bg-stone-900 ${
        leaving ? "motion-safe:animate-done-out" : ""
      }`}
    >
      <div className="pt-0.5">
        <CheckButton task={task} onDone={() => setLeaving(true)} />
      </div>
      <button onClick={() => openEdit(task.id)} className="min-w-0 flex-1 text-left">
        <p dir="auto" className={`text-sm transition ${done || leaving ? "text-stone-400 line-through" : ""}`}>{task.title}</p>
        <div className="mt-1">
          <TaskMeta task={task} area={area} showArea={showArea} />
        </div>
      </button>
      <SourceLink task={task} compact />
    </li>
  );
}

export function TaskList({ tasks, areas, showArea = true }: { tasks: Task[]; areas: Area[]; showArea?: boolean }) {
  const byId = Object.fromEntries(areas.map((a) => [a.id, a]));
  return (
    <ul className="space-y-2">
      {tasks.map((t) => (
        <TaskItem key={t.id} task={t} area={t.areaId ? byId[t.areaId] : undefined} showArea={showArea} />
      ))}
    </ul>
  );
}
