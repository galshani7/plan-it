"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import { ChevronRight } from "lucide-react";
import { useAppState } from "@/lib/data";
import { compareTasks, dueState } from "@/lib/dates";
import { QuickAdd } from "@/components/QuickAdd";
import { Sidebar, type Filter } from "@/components/Sidebar";
import { TaskForm } from "@/components/TaskForm";
import { TaskItem } from "@/components/TaskItem";
import type { Task } from "@/types";

export function PlannerApp() {
  const state = useAppState();
  const [filter, setFilter] = useState<Filter>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);

  const areas = useMemo(() => [...(state?.areas ?? [])].sort((a, b) => a.order - b.order), [state?.areas]);
  const areaById = useMemo(() => Object.fromEntries(areas.map((a) => [a.id, a])), [areas]);

  const { open, done, counts, overdueCount } = useMemo(() => {
    const tasks = state?.tasks ?? [];
    const counts: Record<string, number> = { all: 0 };
    for (const t of tasks) {
      if (t.status === "done") continue;
      counts.all++;
      counts[t.areaId] = (counts[t.areaId] ?? 0) + 1;
    }
    const visible = tasks.filter((t) => filter === "all" || t.areaId === filter);
    const open = visible.filter((t) => t.status !== "done").sort(compareTasks);
    const done = visible
      .filter((t) => t.status === "done")
      .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));
    const overdueCount = open.filter((t) => dueState(t) === "overdue").length;
    return { open, done, counts, overdueCount };
  }, [state?.tasks, filter]);

  if (!state) {
    return <div className="flex flex-1 items-center justify-center text-sm text-zinc-400">Loading…</div>;
  }

  const editing = state.tasks.find((t) => t.id === editingId) ?? null;
  const currentArea = filter === "all" ? null : areaById[filter];
  const onEdit = (t: Task) => setEditingId(t.id);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 md:flex-row md:gap-10 md:py-10">
      <aside className="md:w-56 md:shrink-0">
        <div className="mb-4 hidden px-3 md:block">
          <p className="text-lg font-semibold tracking-tight">Plan It</p>
          <p className="text-xs text-zinc-500">{format(new Date(), "EEEE, d MMMM")}</p>
        </div>
        <Sidebar areas={areas} counts={counts} filter={filter} onFilter={setFilter} />
      </aside>

      <main className="min-w-0 flex-1 space-y-5">
        <header className="flex items-baseline justify-between">
          <h1 className="text-2xl font-semibold tracking-tight" style={currentArea ? { color: currentArea.color } : undefined}>
            {currentArea?.name ?? "All tasks"}
          </h1>
          {overdueCount > 0 && (
            <span className="text-sm font-medium text-red-600 dark:text-red-400">{overdueCount} overdue</span>
          )}
        </header>

        <QuickAdd areas={areas} defaultAreaId={currentArea?.id ?? areas[0]?.id} />

        {open.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 px-6 py-12 text-center dark:border-zinc-700">
            <p className="font-medium">Nothing to do here 🎉</p>
            <p className="mt-1 text-sm text-zinc-500">Add a task above. Press <kbd className="font-mono">N</kbd> to jump to the input.</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {open.map((t) => <TaskItem key={t.id} task={t} area={filter === "all" ? areaById[t.areaId] : undefined} onEdit={onEdit} />)}
          </ul>
        )}

        {done.length > 0 && (
          <section>
            <button
              onClick={() => setShowDone((v) => !v)}
              aria-expanded={showDone}
              className="flex items-center gap-1 text-sm font-medium text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
            >
              <ChevronRight className={`size-4 transition ${showDone ? "rotate-90" : ""}`} aria-hidden />
              Completed ({done.length})
            </button>
            {showDone && (
              <ul className="mt-2 space-y-2">
                {done.map((t) => <TaskItem key={t.id} task={t} area={filter === "all" ? areaById[t.areaId] : undefined} onEdit={onEdit} />)}
              </ul>
            )}
          </section>
        )}
      </main>

      <TaskForm task={editing} areas={areas} onClose={() => setEditingId(null)} />
    </div>
  );
}
