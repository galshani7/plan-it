"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, Flag, Plus } from "lucide-react";
import { addTask } from "@/lib/data";
import { dueLabel } from "@/lib/dates";
import { parseQuickAdd } from "@/lib/parseQuickAdd";
import { AreaIcon } from "@/components/AreaIcon";
import type { Area } from "@/types";

export function QuickAdd({ areas, defaultAreaId }: { areas: Area[]; defaultAreaId: string }) {
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => parseQuickAdd(text, areas), [text, areas]);
  const area = areas.find((a) => a.id === (parsed.areaId ?? defaultAreaId)) ?? areas[0];

  // press "n" anywhere to jump to quick add
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      if (e.key !== "n" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (target.closest("input, textarea, select, [contenteditable], dialog")) return;
      e.preventDefault();
      inputRef.current?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!parsed.title) return;
    addTask({
      title: parsed.title,
      areaId: area.id,
      dueDate: parsed.dueDate,
      dueTime: parsed.dueTime,
      priority: parsed.priority ?? "medium",
    });
    setText("");
  }

  const hasMeta = text.trim().length > 0;

  return (
    <form onSubmit={submit} className="rounded-xl border border-zinc-200 bg-white shadow-sm focus-within:ring-2 focus-within:ring-indigo-500 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center gap-2 px-3">
        <Plus className="size-5 shrink-0 text-zinc-400" aria-hidden />
        <label htmlFor="quick-add" className="sr-only">Add a task</label>
        <input
          id="quick-add"
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Add a task… e.g. Submit HW3 #uni tomorrow 23:59 !high"
          autoComplete="off"
          className="w-full bg-transparent py-3 text-sm outline-none placeholder:text-zinc-400"
        />
        <kbd className="hidden rounded border border-zinc-200 px-1.5 text-xs text-zinc-400 sm:block dark:border-zinc-700">N</kbd>
        <button
          type="submit"
          disabled={!parsed.title}
          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-40"
        >
          Add
        </button>
      </div>
      {hasMeta && (
        <div className="flex flex-wrap items-center gap-2 border-t border-zinc-100 px-3 py-2 text-xs text-zinc-500 dark:border-zinc-800">
          <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5" style={{ backgroundColor: `${area.color}1f`, color: area.color }}>
            <AreaIcon icon={area.icon} className="size-3" /> {area.name}
          </span>
          {parsed.dueDate && (
            <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 dark:bg-zinc-800">
              <CalendarDays className="size-3" aria-hidden /> {dueLabel(parsed)}
            </span>
          )}
          {parsed.priority && (
            <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 dark:bg-zinc-800">
              <Flag className="size-3" aria-hidden /> {parsed.priority}
            </span>
          )}
          <span className="ml-auto hidden sm:inline">#area · !high · today/tomorrow/fri/24/12 · 14:00</span>
        </div>
      )}
    </form>
  );
}
