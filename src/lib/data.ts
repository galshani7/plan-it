"use client";

/**
 * All data access goes through this module.
 * Milestone 1 stores everything in localStorage; milestone 6 swaps the
 * internals for Supabase while keeping the same exported functions.
 */
import { useSyncExternalStore } from "react";
import type { AppState, Area, Task } from "@/types";

const STORAGE_KEY = "plan-it:v1";

export const DEFAULT_AREAS: Area[] = [
  { id: "university", name: "University", color: "#6366F1", icon: "graduation-cap", order: 0 },
  { id: "work", name: "Work", color: "#F59E0B", icon: "briefcase", order: 1 },
  { id: "personal", name: "Personal", color: "#10B981", icon: "house", order: 2 },
];

function initialState(): AppState {
  return { version: 1, areas: DEFAULT_AREAS, tasks: [] };
}

let state: AppState | null = null;
const listeners = new Set<() => void>();

function load(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialState();
    const parsed = JSON.parse(raw) as AppState;
    if (parsed?.version !== 1 || !Array.isArray(parsed.tasks)) return initialState();
    return { ...parsed, areas: parsed.areas?.length ? parsed.areas : DEFAULT_AREAS };
  } catch {
    return initialState();
  }
}

function setState(next: AppState) {
  state = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // storage full or disabled: keep working in memory
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // keep multiple open tabs in sync
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      state = load();
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot(): AppState {
  if (!state) state = load();
  return state;
}

function getServerSnapshot(): AppState | null {
  return null; // nothing to render on the server: data lives in the browser
}

/** Returns null during server render / hydration, then the real state. */
export function useAppState(): AppState | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

// ---------- mutations ----------

export type NewTask = Omit<Task, "id" | "createdAt" | "status" | "urgent"> &
  Partial<Pick<Task, "status" | "urgent">>;

export function addTask(input: NewTask): Task {
  const task: Task = {
    status: "todo",
    urgent: false,
    ...input,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  const s = getSnapshot();
  setState({ ...s, tasks: [...s.tasks, task] });
  return task;
}

export function updateTask(id: string, patch: Partial<Omit<Task, "id" | "createdAt">>) {
  const s = getSnapshot();
  setState({
    ...s,
    tasks: s.tasks.map((t) => {
      if (t.id !== id) return t;
      const next = { ...t, ...patch };
      if (patch.status === "done" && t.status !== "done") next.completedAt = new Date().toISOString();
      if (patch.status && patch.status !== "done") delete next.completedAt;
      return next;
    }),
  });
}

export function toggleTask(id: string) {
  const t = getSnapshot().tasks.find((x) => x.id === id);
  if (t) updateTask(id, { status: t.status === "done" ? "todo" : "done" });
}

export function deleteTask(id: string) {
  const s = getSnapshot();
  setState({ ...s, tasks: s.tasks.filter((t) => t.id !== id) });
}
