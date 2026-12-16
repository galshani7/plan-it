"use client";

import { ListTodo } from "lucide-react";
import { AreaIcon } from "@/components/AreaIcon";
import type { Area } from "@/types";

export type Filter = "all" | string; // "all" or an area id

export function Sidebar({
  areas,
  counts,
  filter,
  onFilter,
}: {
  areas: Area[];
  counts: Record<string, number>;
  filter: Filter;
  onFilter: (f: Filter) => void;
}) {
  const item = (active: boolean) =>
    `flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition ${
      active ? "bg-zinc-200/70 font-medium dark:bg-zinc-800" : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
    }`;

  return (
    <nav aria-label="Areas" className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
      <button onClick={() => onFilter("all")} className={item(filter === "all")} aria-current={filter === "all" ? "page" : undefined}>
        <ListTodo className="size-4" aria-hidden />
        <span className="flex-1 text-left whitespace-nowrap">All tasks</span>
        <span className="text-xs text-zinc-400">{counts.all ?? 0}</span>
      </button>
      <p className="mt-4 mb-1 hidden px-3 text-xs font-medium tracking-wide text-zinc-400 uppercase md:block">Areas</p>
      {areas.map((a) => (
        <button key={a.id} onClick={() => onFilter(a.id)} className={item(filter === a.id)} aria-current={filter === a.id ? "page" : undefined}>
          <AreaIcon icon={a.icon} className="size-4" style={{ color: a.color }} />
          <span className="flex-1 text-left whitespace-nowrap">{a.name}</span>
          <span className="text-xs text-zinc-400">{counts[a.id] ?? 0}</span>
        </button>
      ))}
    </nav>
  );
}
