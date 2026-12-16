"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, Flag, Inbox, Plus } from "lucide-react";
import { addTask } from "@/lib/data";
import { dueLabel } from "@/lib/dates";
import { parseQuickAdd } from "@/lib/parseQuickAdd";
import { AreaIcon } from "@/components/AreaIcon";
import type { Area } from "@/types";

/** One input for capturing anything. Without #area the task goes to the Inbox, to sort later. */
export function QuickAdd({ areas, autoFocus, onAdded }: { areas: Area[]; autoFocus?: boolean; onAdded?: () => void }) {
  const [text, setText] = useState("");
  const [flash, setFlash] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => parseQuickAdd(text, areas), [text, areas]);
  const area = areas.find((a) => a.id === parsed.areaId);

  // press "n" anywhere to jump to quick add
  useEffect(() => {
    if (autoFocus) return; // the mobile sheet focuses itself
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      if (e.key !== "n" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (target.closest("input, textarea, select, [contenteditable], dialog")) return;
      e.preventDefault();
      inputRef.current?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [autoFocus]);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(""), 2200);
    return () => clearTimeout(t);
  }, [flash]);

  function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!parsed.title) return;
    addTask({
      title: parsed.title,
      areaId: area?.id,
      dueDate: parsed.dueDate,
      dueTime: parsed.dueTime,
      priority: parsed.priority ?? "medium",
    });
    setText("");
    setFlash(area ? `Added to ${area.name}` : "Added to Inbox, sort it when you're ready");
    onAdded?.();
  }

  return (
    <div>
      <form
        onSubmit={submit}
        className="rounded-2xl border border-stone-200/80 bg-white shadow-sm transition focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100 dark:border-stone-800 dark:bg-stone-900 dark:focus-within:ring-violet-950"
      >
        <div className="flex items-center gap-2 px-3">
          <Plus className="size-5 shrink-0 text-stone-400" aria-hidden />
          <label htmlFor={autoFocus ? "quick-add-sheet" : "quick-add"} className="sr-only">Add a task</label>
          <input
            id={autoFocus ? "quick-add-sheet" : "quick-add"}
            ref={inputRef}
            autoFocus={autoFocus}
            dir="auto"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="What's on your mind?"
            autoComplete="off"
            className="w-full bg-transparent py-3.5 text-sm outline-none placeholder:text-stone-400"
          />
          {!autoFocus && (
            <kbd className="hidden rounded-md border border-stone-200 px-1.5 text-xs text-stone-400 sm:block dark:border-stone-700">N</kbd>
          )}
          <button
            type="submit"
            disabled={!parsed.title}
            className="rounded-xl bg-stone-900 px-3.5 py-1.5 text-sm font-medium text-stone-50 transition hover:bg-stone-700 disabled:opacity-30 dark:bg-stone-100 dark:text-stone-900"
          >
            Add
          </button>
        </div>
        {text.trim() && (
          <div className="flex flex-wrap items-center gap-2 border-t border-stone-100 px-3 py-2 text-xs text-stone-500 dark:border-stone-800">
            {area ? (
              <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium" style={{ backgroundColor: `${area.color}22`, color: area.color }}>
                <AreaIcon icon={area.icon} className="size-3" /> {area.name}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 dark:bg-stone-800">
                <Inbox className="size-3" aria-hidden /> Inbox
              </span>
            )}
            {parsed.dueDate && (
              <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 dark:bg-stone-800">
                <CalendarDays className="size-3" aria-hidden /> {dueLabel(parsed)}
              </span>
            )}
            {parsed.priority && (
              <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 dark:bg-stone-800">
                <Flag className="size-3" aria-hidden /> {parsed.priority}
              </span>
            )}
            <span className="ml-auto hidden sm:inline">#uni #work #personal · !high · tomorrow · fri · 24/12 · 14:00</span>
          </div>
        )}
      </form>
      <p aria-live="polite" className="h-5 px-3 pt-1 text-xs text-stone-500">
        {flash && <span className="motion-safe:animate-fade-up inline-block">✓ {flash}</span>}
      </p>
    </div>
  );
}
