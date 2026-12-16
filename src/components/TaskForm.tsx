"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { updateTask } from "@/lib/data";
import type { Area, Priority, Task, TaskStatus } from "@/types";

const field =
  "w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-950";
const labelCls = "mb-1 block text-xs font-medium text-zinc-500";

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
      className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-2xl bg-white p-0 text-zinc-900 shadow-xl backdrop:bg-black/40 dark:bg-zinc-900 dark:text-zinc-100"
    >
      {task && <FormBody key={task.id} task={task} areas={areas} onClose={onClose} />}
    </dialog>
  );
}

function FormBody({ task, areas, onClose }: { task: Task; areas: Area[]; onClose: () => void }) {
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes ?? "");
  const [areaId, setAreaId] = useState(task.areaId);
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
      areaId,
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
        <h2 className="text-base font-semibold">Edit task</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800">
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
        <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} className="size-4 accent-indigo-600" />
        Urgent
      </label>

      <div>
        <label htmlFor="tf-notes" className={labelCls}>Notes</label>
        <textarea id="tf-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className={field} />
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800">
          Cancel
        </button>
        <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500">
          Save
        </button>
      </div>
    </form>
  );
}
