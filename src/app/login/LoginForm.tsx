"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MailCheck } from "lucide-react";
import { signInWithEmail, useAppState } from "@/lib/data";
import { SetupNotice } from "@/components/SetupNotice";

export function LoginForm() {
  const state = useAppState();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [phase, setPhase] = useState<"idle" | "sending" | "sent">("idle");
  // /auth/callback sends us back here with ?error=link when the email link fails
  const linkError = useSearchParams().get("error") === "link";
  const [error, setError] = useState(linkError ? "That sign-in link is invalid or expired. Request a new one." : "");

  // already signed in → go to the app
  useEffect(() => {
    if (state?.userEmail) router.replace("/");
  }, [state?.userEmail, router]);

  if (state?.status === "not_configured") return <SetupNotice />;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPhase("sending");
    setError("");
    const { error } = await signInWithEmail(email.trim());
    if (error) {
      setError(error.message);
      setPhase("idle");
    } else {
      setPhase("sent");
    }
  }

  return (
    <main className="flex flex-1 items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <h1 className="text-xl font-semibold tracking-tight">Plan It</h1>
        <p className="mt-1 text-sm text-zinc-500">University, work and personal tasks in one place.</p>

        {phase === "sent" ? (
          <div className="mt-6 flex gap-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
            <MailCheck className="size-5 shrink-0" aria-hidden />
            <p>
              Check <strong>{email}</strong> for a sign-in link. Open it in this browser.
            </p>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-3">
            <label htmlFor="email" className="block text-xs font-medium text-zinc-500">Email</label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-950"
            />
            <button
              type="submit"
              disabled={phase === "sending"}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {phase === "sending" ? "Sending…" : "Email me a sign-in link"}
            </button>
          </form>
        )}

        {error && <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
      </div>
    </main>
  );
}
