"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CalendarDays, Inbox, LayoutGrid, LogOut, Plug, Plus, Sun, X } from "lucide-react";
import { dismissError, signOut, useAppState } from "@/lib/data";
import { isInInbox } from "@/lib/planning";
import { QuickAdd } from "@/components/QuickAdd";
import { SetupNotice } from "@/components/SetupNotice";
import { TaskForm } from "@/components/TaskForm";

// ---------- "edit this task" from anywhere ----------

const EditContext = createContext<(taskId: string) => void>(() => {});
export const useEditTask = () => useContext(EditContext);

const NAV = [
  { href: "/", label: "Today", icon: Sun },
  { href: "/inbox", label: "Inbox", icon: Inbox },
  { href: "/upcoming", label: "Upcoming", icon: CalendarDays },
  { href: "/areas", label: "Areas", icon: LayoutGrid },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const state = useAppState();
  const router = useRouter();
  const pathname = usePathname();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const openEdit = useCallback((id: string) => setEditingId(id), []);

  const inboxCount = useMemo(() => state?.tasks.filter(isInInbox).length ?? 0, [state?.tasks]);

  useEffect(() => {
    if (state?.status === "signed_out") router.replace("/login");
  }, [state?.status, router]);

  if (state?.status === "not_configured") return <SetupNotice />;

  if (state?.status === "error" && !state.tasks.length) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center text-sm">
        <p className="font-medium text-red-600 dark:text-red-400">Couldn&apos;t load your tasks</p>
        <p className="max-w-md text-stone-500">{state.error}</p>
        <button onClick={() => location.reload()} className="rounded-xl bg-stone-900 px-3 py-1.5 text-stone-50 dark:bg-stone-100 dark:text-stone-900">
          Try again
        </button>
      </div>
    );
  }

  // Loading (and prerendering, where there is no data yet): keep the frame and render the page,
  // whose <WhenReady> shows the loading state. Next.js needs {children} rendered to validate routes.
  const ready = state?.status === "ready";
  const areas = state?.areas ?? [];
  const editing = state?.tasks.find((t) => t.id === editingId) ?? null;
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <EditContext.Provider value={openEdit}>
      <div className="mx-auto flex w-full max-w-5xl flex-1 gap-10 px-4 pt-6 pb-28 md:py-10">
        {/* desktop sidebar */}
        <aside className="hidden w-52 shrink-0 md:block">
          <div className="mb-6 px-3">
            <p className="font-heading text-xl font-extrabold tracking-tight">🌿 Plan It</p>
          </div>
          <nav aria-label="Main" className="space-y-1">
            {NAV.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={isActive(href) ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition ${
                  isActive(href)
                    ? "bg-white font-semibold shadow-sm dark:bg-stone-800"
                    : "text-stone-600 hover:bg-white/60 dark:text-stone-400 dark:hover:bg-stone-800/50"
                }`}
              >
                <Icon className="size-4" aria-hidden />
                <span className="flex-1">{label}</span>
                {href === "/inbox" && inboxCount > 0 && <Badge count={inboxCount} />}
              </Link>
            ))}
          </nav>
          <Link
            href="/connections"
            aria-current={isActive("/connections") ? "page" : undefined}
            className={`mt-1 flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition ${
              isActive("/connections")
                ? "bg-white font-semibold shadow-sm dark:bg-stone-800"
                : "text-stone-600 hover:bg-white/60 dark:text-stone-400 dark:hover:bg-stone-800/50"
            }`}
          >
            <Plug className="size-4" aria-hidden /> Connections
          </Link>
          <div className="mt-8 border-t border-stone-200 px-3 pt-4 dark:border-stone-800">
            <p className="truncate text-xs text-stone-500" title={state?.userEmail}>{state?.userEmail}</p>
            <button onClick={() => void signOut()} className="mt-2 inline-flex items-center gap-1.5 text-xs text-stone-500 hover:text-stone-900 dark:hover:text-stone-100">
              <LogOut className="size-3.5" aria-hidden /> Sign out
            </button>
          </div>
        </aside>

        <main className="min-w-0 flex-1 space-y-6">
          {/* mobile top bar */}
          <div className="-mt-2 flex items-center justify-between md:hidden">
            <p className="font-heading text-lg font-extrabold tracking-tight">🌿 Plan It</p>
            <Link href="/connections" aria-label="Connections" aria-current={isActive("/connections") ? "page" : undefined} className="rounded-xl p-2 text-stone-500 hover:bg-white dark:hover:bg-stone-800">
              <Plug className="size-5" aria-hidden />
            </Link>
          </div>
          {state?.error && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
              <p className="flex-1">Couldn&apos;t save your last change: {state.error}</p>
              <button onClick={dismissError} aria-label="Dismiss" className="rounded p-0.5 hover:bg-red-100 dark:hover:bg-red-900">
                <X className="size-4" aria-hidden />
              </button>
            </div>
          )}
          <div className="hidden md:block">
            {ready && <QuickAdd areas={areas} />}
          </div>
          {children}
        </main>
      </div>

      {/* mobile: floating + and bottom tabs */}
      <button
        onClick={() => setSheetOpen(true)}
        disabled={!ready}
        aria-label="Add a task"
        className="fixed right-5 bottom-20 z-20 flex size-14 items-center justify-center rounded-full bg-stone-900 text-stone-50 shadow-lg transition active:scale-95 md:hidden dark:bg-stone-100 dark:text-stone-900"
      >
        <Plus className="size-6" aria-hidden />
      </button>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 border-t border-stone-200 bg-[var(--background)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden dark:border-stone-800">
        <div className="mx-auto flex max-w-md">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={`relative flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] ${
                isActive(href) ? "font-semibold text-stone-900 dark:text-stone-50" : "text-stone-400"
              }`}
            >
              <Icon className="size-5" aria-hidden />
              {label}
              {href === "/inbox" && inboxCount > 0 && (
                <span className="absolute top-1.5 left-1/2 ml-2"><Badge count={inboxCount} /></span>
              )}
            </Link>
          ))}
        </div>
      </nav>

      <QuickAddSheet open={sheetOpen} onClose={() => setSheetOpen(false)}>
        <QuickAdd areas={areas} autoFocus onAdded={() => setSheetOpen(false)} />
      </QuickAddSheet>
      <TaskForm task={editing} areas={areas} onClose={() => setEditingId(null)} />
    </EditContext.Provider>
  );
}

function Badge({ count }: { count: number }) {
  return (
    <span className="rounded-full bg-[#E0894F] px-1.5 py-px text-[10px] font-bold text-white" aria-label={`${count} in inbox`}>
      {count}
    </span>
  );
}

function QuickAddSheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label="Add a task"
      className="mx-auto mt-auto mb-0 w-full max-w-none rounded-t-3xl bg-[var(--background)] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-[var(--foreground)] backdrop:bg-black/30"
    >
      {open && children}
    </dialog>
  );
}

/** Wrap each page's content: shows the loading state until the user's data has arrived. */
export function WhenReady({ children }: { children: React.ReactNode }) {
  const state = useAppState();
  if (state?.status !== "ready") {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <span className="text-3xl motion-safe:animate-pulse" role="status" aria-label="Loading">🌿</span>
      </div>
    );
  }
  return <>{children}</>;
}
