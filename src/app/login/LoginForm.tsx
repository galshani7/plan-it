"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signInWithPassword, signUpWithPassword, useAppState } from "@/lib/data";
import { SetupNotice } from "@/components/SetupNotice";

const field =
  "w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-violet-300 dark:border-stone-700 dark:bg-stone-950";
const primary =
  "w-full rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-medium text-stone-50 transition hover:bg-stone-700 disabled:opacity-50 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-300";

export function LoginForm() {
  const state = useAppState();
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // signed in → go to the app
  useEffect(() => {
    if (state?.userEmail) router.replace("/");
  }, [state?.userEmail, router]);

  if (state?.status === "not_configured") return <SetupNotice />;

  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    if (mode === "signin") {
      const { error } = await signInWithPassword(email.trim(), password);
      if (error) setError(error.message === "Invalid login credentials" ? "Wrong email or password." : error.message);
    } else {
      const { data, error } = await signUpWithPassword(email.trim(), password);
      if (error) setError(error.message);
      else if (!data.session)
        setNotice("Account created, but Supabase wants to confirm the email first. Turn off \"Confirm email\" in Supabase (see README), then sign in.");
    }
    setBusy(false);
    // on success the auth listener in lib/data.ts loads the data and the effect above redirects
  }

  return (
    <main className="flex flex-1 items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-3xl border border-stone-200/80 bg-white p-7 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <p className="text-3xl" aria-hidden>🌿</p>
        <h1 className="mt-2 font-heading text-2xl font-bold tracking-tight">Plan It</h1>
        <p className="mt-1 text-sm text-stone-500">Empty your head. Pick what matters today.</p>

        <form onSubmit={submit} className="mt-6 space-y-3">
          <div>
            <label htmlFor="email" className="mb-1 block text-xs font-medium text-stone-500">Email</label>
            <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
          </div>
          <div>
            <label htmlFor="password" className="mb-1 block text-xs font-medium text-stone-500">Password</label>
            <input
              id="password"
              type="password"
              required
              minLength={mode === "signup" ? 8 : undefined}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={field}
            />
            {mode === "signup" && <p className="mt-1 text-xs text-stone-400">At least 8 characters. Let your browser save it.</p>}
          </div>
          <button type="submit" disabled={busy} className={primary}>
            {busy ? "One moment…" : mode === "signin" ? "Sign in" : "Create account"}
          </button>
        </form>

        <button
          onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(""); setNotice(""); }}
          className="mt-4 w-full text-xs text-stone-500 hover:text-stone-800 dark:hover:text-stone-200"
        >
          {mode === "signin" ? "First time? Create your account" : "Already have an account? Sign in"}
        </button>

        {error && <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
        {notice && <p role="status" className="mt-3 text-sm text-amber-700 dark:text-amber-300">{notice}</p>}
      </div>
    </main>
  );
}
