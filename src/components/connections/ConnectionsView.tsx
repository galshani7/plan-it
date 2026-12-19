"use client";

import { useCallback, useEffect, useState } from "react";
import { formatDistanceToNow, parseISO } from "date-fns";
import { Check, Copy, RefreshCw, Trash2 } from "lucide-react";
import {
  createGoogleKey,
  deleteGoogleKey,
  loadConnections,
  refresh,
  saveMoodleUrl,
  syncMoodle,
  type Connections,
  type GoogleKey,
} from "@/lib/data";
import { APPS_SCRIPT_MANIFEST, appsScriptCode } from "@/lib/appsScript";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/env";

const card = "rounded-3xl border border-stone-200/70 bg-white p-5 sm:p-6 dark:border-stone-800 dark:bg-stone-900";
const field =
  "w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-300 dark:border-stone-700 dark:bg-stone-950";
const primary =
  "rounded-xl bg-stone-900 px-4 py-2 text-sm font-medium text-stone-50 hover:bg-stone-700 disabled:opacity-50 dark:bg-stone-100 dark:text-stone-900";
const ghost = "rounded-xl px-3 py-2 text-sm text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800";

const ago = (iso?: string) => (iso ? formatDistanceToNow(parseISO(iso), { addSuffix: true }) : "never");

export function ConnectionsView() {
  const [data, setData] = useState<Connections | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const reload = useCallback(() => {
    loadConnections().then(setData, (e: Error) => setLoadError(e.message));
  }, []);
  useEffect(reload, [reload]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-heading text-3xl font-extrabold tracking-tight">Connections</h1>
        <p className="mt-1 text-stone-500">Bring Moodle deadlines, starred emails, Google Tasks and your calendar into Plan It. Read-only: nothing is ever sent or changed on their side.</p>
      </header>

      {loadError && <p role="alert" className="text-sm text-red-600">{loadError}</p>}
      {data?.notSetUp && (
        <p role="alert" className={`${card} text-sm`}>
          One more database step first: in Supabase → SQL Editor, run the latest <code>supabase/schema.sql</code> again (it&apos;s safe to re-run), then reload this page.
        </p>
      )}
      {data && !data.notSetUp && (
        <>
          <MoodleCard data={data} onChange={reload} />
          <GoogleCard keys={data.googleKeys} onChange={reload} />
        </>
      )}
    </div>
  );
}

// ---------- Moodle ----------

function MoodleCard({ data, onChange }: { data: Connections; onChange: () => void }) {
  const [editing, setEditing] = useState(!data.moodleUrl);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function sync() {
    setBusy(true);
    setMessage(null);
    const r = await syncMoodle(true);
    setBusy(false);
    if (r?.error) setMessage(`⚠️ ${r.error}`);
    else if (r) setMessage(`Found ${r.found ?? 0} upcoming deadline${r.found === 1 ? "" : "s"}: ${r.added ?? 0} new, ${r.updated ?? 0} changed.`);
    onChange();
  }

  async function save(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    try {
      await saveMoodleUrl(url.trim());
      setEditing(false);
      setUrl("");
      await sync();
    } catch (err) {
      setMessage(`⚠️ ${(err as Error).message}`);
      setBusy(false);
    }
  }

  async function disconnect() {
    if (!confirm("Stop importing from Moodle? Tasks already imported stay.")) return;
    await saveMoodleUrl(null);
    setEditing(true);
    onChange();
  }

  return (
    <section className={card} aria-labelledby="moodle-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="moodle-title" className="font-heading text-lg font-bold">🎓 Moodle</h2>
          <p className="text-sm text-stone-500">Assignment and quiz deadlines go straight into University, with their dates.</p>
        </div>
        {data.moodleUrl && <StatusDot ok={!data.moodleError} />}
      </div>

      {data.moodleUrl && !editing && (
        <div className="mt-4 space-y-3">
          <p className="text-sm">
            Connected · last synced <span className="font-medium">{ago(data.moodleSyncedAt)}</span>
          </p>
          {data.moodleError && <p className="text-sm text-red-600 dark:text-red-400">⚠️ {data.moodleError}</p>}
          <div className="flex flex-wrap gap-2">
            <button onClick={() => void sync()} disabled={busy} className={primary}>
              <RefreshCw className={`mr-1.5 inline size-3.5 ${busy ? "animate-spin" : ""}`} aria-hidden /> Sync now
            </button>
            <button onClick={() => setEditing(true)} className={ghost}>Change link</button>
            <button onClick={() => void disconnect()} className={ghost}>Disconnect</button>
          </div>
        </div>
      )}

      {editing && (
        <form onSubmit={save} className="mt-4 space-y-3">
          <ol className="list-decimal space-y-1 pl-5 text-sm text-stone-600 dark:text-stone-300">
            <li>Open Moodle (moodle.tau.ac.il) → <b>Calendar</b> → <b>Export calendar</b> (or <b>Import or export calendars</b> → Export).</li>
            <li>Events to export: <b>All events</b>. Time period: <b>Recent and next 60 days</b>.</li>
            <li>Press <b>Get calendar URL</b> and copy the link it shows.</li>
          </ol>
          <label htmlFor="moodle-url" className="sr-only">Moodle calendar link</label>
          <input
            id="moodle-url"
            type="url"
            required
            pattern="https://.*"
            placeholder="https://moodle.tau.ac.il/calendar/export_execute.php?userid=…"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className={field}
          />
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className={primary}>{busy ? "Connecting…" : "Connect Moodle"}</button>
            {data.moodleUrl && <button type="button" onClick={() => setEditing(false)} className={ghost}>Cancel</button>}
          </div>
        </form>
      )}
      {message && <p role="status" className="mt-3 text-sm text-stone-600 dark:text-stone-300">{message}</p>}
    </section>
  );
}

// ---------- Google (Gmail, Tasks, Calendar) via Apps Script ----------

function GoogleCard({ keys, onChange }: { keys: GoogleKey[]; onChange: () => void }) {
  const [label, setLabel] = useState(keys.length === 0 ? "Personal" : keys.some((k) => k.label === "Uni") ? "" : "Uni");
  const [created, setCreated] = useState<{ label: string; key: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function add(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const name = label.trim();
      const key = await createGoogleKey(name);
      setCreated({ label: name, key });
      setLabel("");
      onChange();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(k: GoogleKey) {
    if (!confirm(`Disconnect "${k.label}"? Its script will stop working. Tasks already imported stay.`)) return;
    await deleteGoogleKey(k.id);
    onChange();
  }

  return (
    <section className={card} aria-labelledby="google-title">
      <h2 id="google-title" className="font-heading text-lg font-bold">✉️ Gmail · ✅ Google Tasks · 📅 Calendar</h2>
      <p className="text-sm text-stone-500">
        A small script runs inside each Google account every 15 minutes. <b>Star</b> an email (or label it <b>Plan It</b>) and it lands in your Inbox; Google Tasks land there too; your calendar shows on Today and Upcoming.
      </p>

      {keys.length > 0 && (
        <ul className="mt-4 divide-y divide-stone-100 dark:divide-stone-800">
          {keys.map((k) => (
            <li key={k.id} className="flex items-center gap-3 py-2.5 text-sm">
              <StatusDot ok={!!k.lastUsedAt} />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{k.label}</p>
                <p className="text-xs text-stone-500">
                  {k.lastUsedAt ? `Last sync ${ago(k.lastUsedAt)}` : "Waiting for the script's first run"}
                  {k.lastSummary && ` · ${summary(k)}`}
                </p>
              </div>
              <button onClick={() => void remove(k)} aria-label={`Disconnect ${k.label}`} className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-red-600 dark:hover:bg-stone-800">
                <Trash2 className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      {created ? (
        <SetupSteps label={created.label} planItKey={created.key} onDone={() => { setCreated(null); void refresh(); }} />
      ) : (
        <form onSubmit={add} className="mt-4 flex flex-wrap items-end gap-2">
          <div className="min-w-40 flex-1">
            <label htmlFor="g-label" className="mb-1 block text-xs font-medium text-stone-500">Add a Google account, named</label>
            <input id="g-label" required maxLength={30} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Uni / Personal" className={field} />
          </div>
          <button type="submit" disabled={busy} className={primary}>Add account</button>
          {error && <p role="alert" className="w-full text-sm text-red-600">{error}</p>}
        </form>
      )}
    </section>
  );
}

function summary(k: GoogleKey) {
  const s = k.lastSummary!;
  const added = (s.gmail?.added ?? 0) + (s.gtasks?.added ?? 0);
  return `${added} new item${added === 1 ? "" : "s"}${s.events != null ? `, ${s.events} calendar event${s.events === 1 ? "" : "s"}` : ""}`;
}

function SetupSteps({ label, planItKey, onDone }: { label: string; planItKey: string; onDone: () => void }) {
  const code = appsScriptCode({ supabaseUrl: SUPABASE_URL, publishableKey: SUPABASE_KEY, planItKey, label });
  return (
    <div className="mt-5 space-y-4 rounded-2xl bg-stone-50 p-4 text-sm dark:bg-stone-950">
      <p className="font-semibold">Set up “{label}” (about 5 minutes). This page shows the script only once.</p>
      <ol className="list-decimal space-y-3 pl-5 text-stone-700 dark:text-stone-300">
        <li>
          In a browser signed in to your <b>{label}</b> Google account, open{" "}
          <a href="https://script.google.com/home/projects/create" target="_blank" rel="noreferrer noopener" className="font-medium text-violet-600 underline dark:text-violet-400">script.google.com → New project</a>. Name it <i>Plan It sync</i>.
        </li>
        <li>Click ⚙️ <b>Project Settings</b> (left bar) → tick <b>Show &quot;appsscript.json&quot; manifest file in editor</b>.</li>
        <li>
          Back in the editor (&lt;&gt;), open <b>appsscript.json</b> and replace everything with:
          <CodeBlock text={APPS_SCRIPT_MANIFEST} />
        </li>
        <li>
          Open <b>Code.gs</b>, replace everything with this, and press 💾 Save:
          <CodeBlock text={code} />
        </li>
        <li>
          In the toolbar pick the function <b>setup</b> and press <b>▶ Run</b>. Google asks for permission: <b>Review permissions</b> → choose the account → <b>Advanced</b> → <b>Go to Plan It sync (unsafe)</b> → <b>Allow</b>.
          <span className="mt-1 block text-xs text-stone-500">&quot;Unverified&quot; just means it&apos;s your own script, not a published app. It only asks to <i>view</i> your email, tasks and calendar.</span>
        </li>
        <li>That&apos;s it. It syncs now and every 15 minutes. Star an email to try it.</li>
      </ol>
      <p className="text-xs text-stone-500">
        If the uni account says scripts or these permissions are blocked by your organization, TAU doesn&apos;t allow it: use the personal account and forward/star uni emails there instead.
      </p>
      <button onClick={onDone} className={primary}>Done</button>
    </div>
  );
}

function CodeBlock({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="relative mt-2">
      <pre className="max-h-56 overflow-auto rounded-xl bg-stone-900 p-3 text-[11px] leading-relaxed text-stone-100" dir="ltr">{text}</pre>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard.writeText(text).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          });
        }}
        className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-xs text-white hover:bg-white/20"
      >
        {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function StatusDot({ ok }: { ok: boolean }) {
  return <span className={`size-2.5 shrink-0 rounded-full ${ok ? "bg-[#5E9A78]" : "bg-amber-400"}`} aria-label={ok ? "Working" : "Needs attention"} role="img" />;
}
