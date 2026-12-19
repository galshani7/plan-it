"use client";

import { useEffect, useRef, useState } from "react";
import { Trash2, X } from "lucide-react";
import { deleteTask, updateTask } from "@/lib/data";
import { SourceBadge, SourceLink } from "@/components/Source";
import type { Area, Priority, Task, TaskStatus } from "@/types";

const field =
  "w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-300 dark:border-stone-700 dark:bg-stone-950";
const labelCls = "mb-1 block text-xs font-medium text-stone-500";

/** Edit dialog. Open when `task` is set; calls onClose when dismissed. */
export function TaskForm({ task, areas, onClose }: { task: Task | null; areas: Area[]; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (task && !dialog.open) dialog.showModal();
    if (!task && dialog.open) dialog.close();
  }, [task]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()} // click on backdrop
      className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-3xl bg-white p-0 text-stone-900 shadow-xl backdrop:bg-black/40 dark:bg-stone-900 dark:text-stone-100"
    >
      {task && <FormBody key={task.id} task={task} areas={areas} onClose={onClose} />}
    </dialog>
  );
}

function FormBody({ task, areas, onClose }: { task: Task; areas: Area[]; onClose: () => void }) {
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes ?? "");
  const [areaId, setAreaId] = useState(task.areaId ?? "");
  const [dueDate, setDueDate] = useState(task.dueDate ?? "");
  const [dueTime, setDueTime] = useState(task.dueTime ?? "");
  const [priority, setPriority] = useState<Priority>(task.priority);
  const [urgent, setUrgent] = useState(task.urgent);
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [estimate, setEstimate] = useState(task.estimateMinutes?.toString() ?? "");

  function save(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!title.trim()) return;
    updateTask(task.id, {
      title: title.trim(),
      notes: notes.trim() || undefined,
      areaId: areaId || undefined,
      dueDate: dueDate || undefined,
      dueTime: dueDate && dueTime ? dueTime : undefined,
      priority,
      urgent,
      status,
      estimateMinutes: estimate ? Number(estimate) : undefined,
    });
    onClose();
  }

  return (
    <form onSubmit={save} className="space-y-4 p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-heading text-lg font-bold">Edit task</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800">
          <X className="size-4" aria-hidden />
        </button>
      </div>

      <div>
        <label htmlFor="tf-title" className={labelCls}>Title</label>
        <input id="tf-title" value={title} onChange={(e) => setTitle(e.target.value)} required className={field} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="tf-area" className={labelCls}>Area</label>
          <select id="tf-area" value={areaId} onChange={(e) => setAreaId(e.target.value)} className={field}>
            <option value="">📥 Inbox</option>
            {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="tf-status" className={labelCls}>Status</label>
          <select id="tf-status" value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)} className={field}>
            <option value="todo">To do</option>
            <option value="in_progress">In progress</option>
            <option value="done">Done</option>
          </select>
        </div>
        <div>
          <label htmlFor="tf-date" className={labelCls}>Due date</label>
          <input id="tf-date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={field} />
        </div>
        <div>
          <label htmlFor="tf-time" className={labelCls}>Due time</label>
          <input id="tf-time" type="time" value={dueTime} disabled={!dueDate} onChange={(e) => setDueTime(e.target.value)} className={`${field} disabled:opacity-50`} />
        </div>
        <div>
          <label htmlFor="tf-priority" className={labelCls}>Priority</label>
          <select id="tf-priority" value={priority} onChange={(e) => setPriority(e.target.value as Priority)} className={field}>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
        <div>
          <label htmlFor="tf-estimate" className={labelCls}>Estimate (minutes)</label>
          <input id="tf-estimate" type="number" min={1} step={5} value={estimate} onChange={(e) => setEstimate(e.target.value)} className={field} />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} className="size-4 accent-violet-500" />
        Urgent
      </label>

      <div>
        <label htmlFor="tf-notes" className={labelCls}>Notes</label>
        <textarea id="tf-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className={field} />
      </div>
      {task.source && (
        <p className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
          <SourceBadge task={task} />
          <SourceLink task={task} />
        </p>
      )}

      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={() => {
            if (confirm(`Delete "${task.title}"?${task.source ? " It won't be imported again." : ""}`)) {
              deleteTask(task.id);
              onClose();
            }
          }}
          className="mr-auto inline-flex items-center gap-1.5 rounded-xl px-2 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
        >
          <Trash2 className="size-4" aria-hidden /> Delete
        </button>
        <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800">
          Cancel
        </button>
        <button type="submit" className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-stone-50 hover:bg-stone-700 dark:bg-stone-100 dark:text-stone-900">
          Save
        </button>
      </div>
    </form>
  );
}
