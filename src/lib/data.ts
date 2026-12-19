"use client";

/**
 * All data access goes through this module.
 * Data lives in Supabase; this module keeps an in-memory copy so the UI updates
 * instantly (optimistic), then writes the change to the database in the background.
 */
import { useSyncExternalStore } from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { AppState, Area, CalEvent, DailyPlan, Task } from "@/types";

export const DEFAULT_AREAS: Omit<Area, "id">[] = [
  { name: "University", color: "#7C6FD6", icon: "graduation-cap", order: 0 },
  { name: "Work", color: "#E0894F", icon: "briefcase", order: 1 },
  { name: "Personal", color: "#5E9A78", icon: "house", order: 2 },
];

// Tasks saved by the old localStorage version (milestone 1); imported once on first login.
const LEGACY_KEY = "plan-it:v1";

// ---------- row mapping (DB snake_case ↔ app camelCase) ----------

type AreaRow = { id: string; name: string; color: string; icon: string; sort_order: number };
type TaskRow = {
  id: string;
  area_id: string | null;
  title: string;
  notes: string | null;
  due_date: string | null;
  due_time: string | null;
  priority: Task["priority"];
  urgent: boolean;
  status: Task["status"];
  estimate_minutes: number | null;
  created_at: string;
  completed_at: string | null;
  source: Task["source"] | null;
  external_id: string | null;
  source_url: string | null;
  source_account: string | null;
};

type EventRow = {
  source_account: string;
  external_id: string;
  title: string;
  start_date: string;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  url: string | null;
};

const eventFromRow = (r: EventRow): CalEvent => ({
  id: `${r.source_account}:${r.external_id}`,
  account: r.source_account,
  title: r.title,
  date: r.start_date,
  startTime: r.start_time?.slice(0, 5) ?? undefined,
  endTime: r.end_time?.slice(0, 5) ?? undefined,
  location: r.location ?? undefined,
  url: r.url ?? undefined,
});

const areaFromRow = (r: AreaRow): Area => ({
  id: r.id,
  name: r.name,
  color: r.color,
  icon: r.icon as Area["icon"],
  order: r.sort_order,
});

const taskFromRow = (r: TaskRow): Task => ({
  id: r.id,
  areaId: r.area_id ?? undefined,
  title: r.title,
  notes: r.notes ?? undefined,
  dueDate: r.due_date ?? undefined,
  dueTime: r.due_time?.slice(0, 5) ?? undefined, // "23:59:00" → "23:59"
  priority: r.priority,
  urgent: r.urgent,
  status: r.status,
  estimateMinutes: r.estimate_minutes ?? undefined,
  createdAt: r.created_at,
  completedAt: r.completed_at ?? undefined,
  source: r.source ?? undefined,
  externalId: r.external_id ?? undefined,
  sourceUrl: r.source_url ?? undefined,
  sourceAccount: r.source_account ?? undefined,
});

function taskToRow(t: Partial<Task>): Partial<TaskRow> {
  const row: Partial<TaskRow> = {};
  if ("id" in t) row.id = t.id;
  if ("areaId" in t) row.area_id = t.areaId ?? null;
  if ("title" in t) row.title = t.title;
  if ("notes" in t) row.notes = t.notes ?? null;
  if ("dueDate" in t) row.due_date = t.dueDate ?? null;
  if ("dueTime" in t) row.due_time = t.dueTime ?? null;
  if ("priority" in t) row.priority = t.priority;
  if ("urgent" in t) row.urgent = t.urgent;
  if ("status" in t) row.status = t.status;
  if ("estimateMinutes" in t) row.estimate_minutes = t.estimateMinutes ?? null;
  if ("createdAt" in t) row.created_at = t.createdAt;
  if ("completedAt" in t) row.completed_at = t.completedAt ?? null;
  // import fields are only ever written back when restoring a deleted import (Undo)
  if (t.source) row.source = t.source;
  if (t.externalId) row.external_id = t.externalId;
  if (t.sourceUrl) row.source_url = t.sourceUrl;
  if (t.sourceAccount) row.source_account = t.sourceAccount;
  return row;
}

// ---------- store ----------

let state: AppState = isSupabaseConfigured
  ? { status: "loading", areas: [], tasks: [], plans: [], events: [] }
  : { status: "not_configured", areas: [], tasks: [], plans: [], events: [] };
const listeners = new Set<() => void>();
let started = false;
let loadedUserId: string | null = null;
let lastLoadAt = 0;

function setState(patch: Partial<AppState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  start();
  return () => listeners.delete(listener);
}

function start() {
  if (started || !isSupabaseConfigured) return;
  started = true;
  getSupabase().auth.onAuthStateChange((_event, session) => {
    // Supabase advises not to await other calls inside this callback.
    setTimeout(() => void onSession(session), 0);
  });
  // coming back to the app: pick up what Moodle / the Google scripts brought in meanwhile
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && state.status === "ready" && Date.now() - lastLoadAt > 2 * 60_000) {
      void refresh();
      void syncMoodle();
    }
  });
}

/** Reload everything from the database without the loading screen. */
export async function refresh() {
  if (!loadedUserId) return;
  try {
    await loadAll(loadedUserId);
  } catch (e) {
    setState({ error: e instanceof Error ? e.message : String(e) });
  }
}

// ---------- Moodle ----------

const MOODLE_SYNC_KEY = "plan-it:moodle-synced";
const MOODLE_EVERY_MS = 15 * 60_000;

export type MoodleSyncResult = { found?: number; added?: number; updated?: number; skipped?: string; error?: string };

/** Import Moodle deadlines (at most every 15 minutes unless forced). */
export async function syncMoodle(force = false): Promise<MoodleSyncResult | null> {
  try {
    const last = Number(localStorage.getItem(MOODLE_SYNC_KEY) ?? 0);
    if (!force && Date.now() - last < MOODLE_EVERY_MS) return null;
    localStorage.setItem(MOODLE_SYNC_KEY, String(Date.now()));
  } catch {}
  try {
    const res = await fetch("/api/sync/moodle", { method: "POST" });
    const result = (await res.json()) as MoodleSyncResult;
    if ((result.added ?? 0) + (result.updated ?? 0) > 0) await refresh();
    return result;
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

async function onSession(session: Session | null) {
  if (!session) {
    loadedUserId = null;
    setState({ status: "signed_out", userEmail: undefined, areas: [], tasks: [], plans: [], events: [], error: undefined });
    return;
  }
  if (session.user.id === loadedUserId) return; // token refresh etc.
  loadedUserId = session.user.id;
  setState({ status: "loading", userEmail: session.user.email });
  try {
    await loadAll(session.user.id);
  } catch (e) {
    setState({ status: "error", error: e instanceof Error ? e.message : String(e) });
    return;
  }
  void syncMoodle();
}

async function loadAll(userId: string) {
  const sb = getSupabase();

  // first login: create the default areas (unique(user_id, name) makes this safe to repeat)
  let { data: areaRows, error } = await sb.from("areas").select("*").order("sort_order");
  if (error) throw error;
  if (!areaRows?.length) {
    const { error: insErr } = await sb.from("areas").upsert(
      DEFAULT_AREAS.map((a) => ({ name: a.name, color: a.color, icon: a.icon, sort_order: a.order })),
      { onConflict: "user_id,name", ignoreDuplicates: true },
    );
    if (insErr) throw insErr;
    ({ data: areaRows, error } = await sb.from("areas").select("*").order("sort_order"));
    if (error) throw error;
  }
  const areas = (areaRows as AreaRow[]).map(areaFromRow);

  await importLegacyTasks(userId, areas);

  const { data: taskRows, error: taskErr } = await sb.from("tasks").select("*");
  if (taskErr) throw taskErr;

  const since = new Date();
  since.setDate(since.getDate() - 60);
  const { data: planRows, error: planErr } = await sb
    .from("daily_plans")
    .select("plan_date, task_ids")
    .gte("plan_date", since.toISOString().slice(0, 10))
    .order("plan_date");
  if (planErr) throw planErr;

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const { data: eventRows, error: eventErr } = await sb
    .from("events")
    .select("source_account, external_id, title, start_date, start_time, end_time, location, url")
    .gte("start_date", yesterday.toISOString().slice(0, 10));
  // before the Connections SQL has been run the table is missing: just show no events
  const events = eventErr ? [] : (eventRows as EventRow[]).map(eventFromRow);
  lastLoadAt = Date.now();

  setState({
    status: "ready",
    areas,
    tasks: (taskRows as TaskRow[]).map(taskFromRow),
    plans: (planRows as { plan_date: string; task_ids: string[] }[]).map((r) => ({ date: r.plan_date, taskIds: r.task_ids })),
    events: events.sort((a, b) => (a.date + (a.startTime ?? "")).localeCompare(b.date + (b.startTime ?? ""))),
    error: undefined,
  });
}

/** One-time import of tasks created before login existed (milestone 1 stored them in this browser). */
async function importLegacyTasks(userId: string, areas: Area[]) {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(LEGACY_KEY);
  } catch {
    return;
  }
  if (!raw) return;

  try {
    const legacy = JSON.parse(raw) as { areas?: { id: string; name: string }[]; tasks?: Task[] };
    const nameById = Object.fromEntries((legacy.areas ?? []).map((a) => [a.id, a.name]));
    const areaByName = Object.fromEntries(areas.map((a) => [a.name, a.id]));
    const rows = (legacy.tasks ?? []).map((t) => {
      const { id: _oldId, ...rest } = t;
      void _oldId;
      return { ...taskToRow(rest), area_id: areaByName[nameById[t.areaId ?? ""]] ?? areas[0].id };
    });
    if (rows.length) {
      const { error } = await getSupabase().from("tasks").insert(rows);
      if (error) throw error;
    }
    // keep a backup instead of deleting, just in case
    localStorage.setItem(`${LEGACY_KEY}:imported:${userId}`, raw);
    localStorage.removeItem(LEGACY_KEY);
  } catch (e) {
    console.error("Could not import tasks saved in this browser:", e);
  }
}

/** Run a DB write; if it fails, show the error and reload the real data. */
async function persist(write: () => PromiseLike<{ error: unknown }>) {
  const { error } = await write();
  if (error) {
    const message = (error as { message?: string }).message ?? "Could not save your change";
    setState({ error: message });
    if (loadedUserId) await loadAll(loadedUserId).catch(() => {});
    setState({ error: message });
  }
}

const getSnapshot = () => state;
const getServerSnapshot = () => null; // data lives in the browser session, nothing to render on the server

/** Returns null during server render / hydration, then the live state. */
export function useAppState(): AppState | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

// ---------- auth ----------

export async function signInWithPassword(email: string, password: string) {
  return getSupabase().auth.signInWithPassword({ email, password });
}

/** Creating the account. With "Confirm email" turned off in Supabase this signs you in immediately. */
export async function signUpWithPassword(email: string, password: string) {
  return getSupabase().auth.signUp({ email, password });
}

export async function signOut() {
  await getSupabase().auth.signOut();
}

export function dismissError() {
  setState({ error: undefined });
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
  setState({ tasks: [...state.tasks, task] });
  void persist(() => getSupabase().from("tasks").insert(taskToRow(task)));
  return task;
}

export function updateTask(id: string, patch: Partial<Omit<Task, "id" | "createdAt">>) {
  const current = state.tasks.find((t) => t.id === id);
  if (!current) return;
  const change: Partial<Task> = { ...patch };
  if (patch.status === "done" && current.status !== "done") change.completedAt = new Date().toISOString();
  if (patch.status && patch.status !== "done") change.completedAt = undefined;

  setState({ tasks: state.tasks.map((t) => (t.id === id ? { ...t, ...change } : t)) });
  void persist(() => getSupabase().from("tasks").update(taskToRow(change)).eq("id", id));
}

export function toggleTask(id: string) {
  const t = state.tasks.find((x) => x.id === id);
  if (t) updateTask(id, { status: t.status === "done" ? "todo" : "done" });
}

export function deleteTask(id: string) {
  setState({ tasks: state.tasks.filter((t) => t.id !== id) });
  void persist(() => getSupabase().from("tasks").delete().eq("id", id));
}

// ---------- daily plan ----------

/** Save the top 3 for a day (replaces that day's plan). */
export function setDayPlan(date: string, taskIds: string[]) {
  const ids = taskIds.slice(0, 3);
  const plan: DailyPlan = { date, taskIds: ids };
  const others = state.plans.filter((p) => p.date !== date);
  setState({ plans: [...others, plan].sort((a, b) => a.date.localeCompare(b.date)) });
  void persist(() =>
    getSupabase().from("daily_plans").upsert({ plan_date: date, task_ids: ids }, { onConflict: "user_id,plan_date" }),
  );
}

// "Skip for now" on the Plan-your-day screen only needs to be remembered on this device.
const SKIP_KEY = "plan-it:plan-skipped";

export function markPlanSkipped(date: string) {
  try {
    localStorage.setItem(SKIP_KEY, date);
  } catch {}
}

export function wasPlanSkipped(date: string): boolean {
  try {
    return localStorage.getItem(SKIP_KEY) === date;
  } catch {
    return false;
  }
}

/** For pages inside the app shell, which only renders them once data is ready. */
export function useData(): AppState {
  return useAppState() as AppState;
}

/** Undo a delete: put the task back with the same id. */
export function restoreTask(task: Task) {
  setState({ tasks: [...state.tasks, task] });
  void persist(() => getSupabase().from("tasks").insert(taskToRow(task)));
}

// ---------- connections (Moodle link, Google script keys) ----------

export type GoogleKey = {
  id: string;
  label: string;
  createdAt: string;
  lastUsedAt?: string;
  lastSummary?: { gmail?: { added: number; updated: number }; gtasks?: { added: number; updated: number }; events?: number | null };
};

export type Connections = {
  moodleUrl?: string;
  moodleSyncedAt?: string;
  moodleError?: string;
  googleKeys: GoogleKey[];
  notSetUp?: boolean; // the Connections SQL hasn't been run yet
};

export async function loadConnections(): Promise<Connections> {
  const sb = getSupabase();
  const [settings, keys] = await Promise.all([
    sb.from("integration_settings").select("moodle_url, moodle_synced_at, moodle_error").maybeSingle(),
    sb.from("integration_keys").select("id, label, created_at, last_used_at, last_summary").order("created_at"),
  ]);
  if (settings.error?.code === "PGRST205" || keys.error?.code === "PGRST205") return { googleKeys: [], notSetUp: true };
  if (settings.error) throw settings.error;
  if (keys.error) throw keys.error;
  return {
    moodleUrl: settings.data?.moodle_url ?? undefined,
    moodleSyncedAt: settings.data?.moodle_synced_at ?? undefined,
    moodleError: settings.data?.moodle_error ?? undefined,
    googleKeys: (keys.data ?? []).map((k) => ({
      id: k.id,
      label: k.label,
      createdAt: k.created_at,
      lastUsedAt: k.last_used_at ?? undefined,
      lastSummary: k.last_summary ?? undefined,
    })),
  };
}

/** Save (or with null, remove) the Moodle calendar link. */
export async function saveMoodleUrl(url: string | null) {
  const { error } = await getSupabase()
    .from("integration_settings")
    .upsert({ moodle_url: url, moodle_error: null }, { onConflict: "user_id" });
  if (error) throw error;
}

/** Make a key for one Google account's script. The key itself is shown once and only its hash is stored. */
export async function createGoogleKey(label: string): Promise<string> {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const key = "pik_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  const { error } = await getSupabase().from("integration_keys").insert({ label, key_hash: hash });
  if (error) throw error.code === "23505" ? new Error(`You already have an account called "${label}".`) : error;
  return key;
}

export async function deleteGoogleKey(id: string) {
  const { error } = await getSupabase().from("integration_keys").delete().eq("id", id);
  if (error) throw error;
}
