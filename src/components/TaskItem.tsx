"use client";

import { CalendarDays, Check, Flag, Pencil, Trash2 } from "lucide-react";
import { deleteTask, toggleTask } from "@/lib/data";
import { dueLabel, dueState, type DueState } from "@/lib/dates";
import { AreaIcon } from "@/components/AreaIcon";
import type { Area, Task } from "@/types";

const DUE_STYLES: Record<DueState, string> = {
  overdue: "text-red-600 dark:text-red-400 font-medium",
  today: "text-orange-600 dark:text-orange-400 font-medium",
  soon: "text-zinc-700 dark:text-zinc-300",
  later: "text-zinc-500",
  none: "",
};

const PRIORITY_STYLES = {
  high: "text-red-500",
  medium: "text-amber-500",
  low: "text-zinc-400",
} as const;

export function TaskItem({ task, area, onEdit }: { task: Task; area?: Area; onEdit: (t: Task) => void }) {
  const done = task.status === "done";
  const state = done ? "none" : dueState(task);

  return (
    <li className="group flex items-start gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-2.5 transition hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <button
        onClick={() => toggleTask(task.id)}
        aria-label={done ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`}
        className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition ${
          done ? "border-emerald-500 bg-emerald-500 text-white" : "border-zinc-300 hover:border-emerald-500 dark:border-zinc-600"
        }`}
      >
        {done && <Check className="size-3" strokeWidth={3} aria-hidden />}
      </button>

      <button onClick={() => onEdit(task)} className="min-w-0 flex-1 text-left">
        <p className={`text-sm ${done ? "text-zinc-400 line-through" : ""}`}>{task.title}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
          {area && (
            <span className="inline-flex items-center gap-1" style={{ color: area.color }}>
              <AreaIcon icon={area.icon} className="size-3" /> {area.name}
            </span>
          )}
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
          {task.status === "in_progress" && <span className="text-indigo-500">in progress</span>}
        </div>
      </button>

      <div className="flex gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
        <button onClick={() => onEdit(task)} aria-label={`Edit "${task.title}"`} className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800">
          <Pencil className="size-4" aria-hidden />
        </button>
        <button
          onClick={() => confirm(`Delete "${task.title}"?`) && deleteTask(task.id)}
          aria-label={`Delete "${task.title}"`}
          className="rounded-md p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
        >
          <Trash2 className="size-4" aria-hidden />
        </button>
      </div>
    </li>
  );
}
