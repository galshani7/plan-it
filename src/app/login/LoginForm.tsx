"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { sendEmailCode, useAppState, verifyEmailCode } from "@/lib/data";
import { SetupNotice } from "@/components/SetupNotice";

const field =
  "w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-violet-300 dark:border-stone-700 dark:bg-stone-950";
const primary =
  "w-full rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-medium text-stone-50 transition hover:bg-stone-700 disabled:opacity-50 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-300";

export function LoginForm() {
  const state = useAppState();
  const router = useRouter();
  // /auth/callback sends us back here with ?error=link when an email link fails
  const linkError = useSearchParams().get("error") === "link";

  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(linkError ? "That sign-in link didn't work. Request a code instead." : "");

  // already signed in → go to the app
  useEffect(() => {
    if (state?.userEmail) router.replace("/");
  }, [state?.userEmail, router]);

  if (state?.status === "not_configured") return <SetupNotice />;

  async function requestCode(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error } = await sendEmailCode(email.trim());
    setBusy(false);
    if (error) setError(error.message);
    else setStep("code");
  }

  async function checkCode(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error } = await verifyEmailCode(email.trim(), code.trim());
    setBusy(false);
    if (error) setError("That code isn't right or has expired. Try again or request a new one.");
    // on success the auth listener in lib/data.ts loads the data and the effect above redirects
  }

  return (
    <main className="flex flex-1 items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-3xl border border-stone-200/80 bg-white p-7 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <p className="text-3xl" aria-hidden>🌿</p>
        <h1 className="mt-2 font-heading text-2xl font-bold tracking-tight">Plan It</h1>
        <p className="mt-1 text-sm text-stone-500">Empty your head. Pick what matters today.</p>

        {step === "email" ? (
          <form onSubmit={requestCode} className="mt-6 space-y-3">
            <label htmlFor="email" className="block text-xs font-medium text-stone-500">Email</label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={field}
            />
            <button type="submit" disabled={busy} className={primary}>
              {busy ? "Sending…" : "Send me a code"}
            </button>
          </form>
        ) : (
          <form onSubmit={checkCode} className="mt-6 space-y-3">
            <label htmlFor="code" className="block text-xs font-medium text-stone-500">
              Code sent to <strong className="text-stone-700 dark:text-stone-300">{email}</strong>
            </label>
            <input
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6,8}"
              maxLength={8}
              required
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              placeholder="123456"
              className={`${field} text-center font-mono text-lg tracking-[0.4em]`}
            />
            <button type="submit" disabled={busy || code.length < 6} className={primary}>
              {busy ? "Checking…" : "Sign in"}
            </button>
            <button
              type="button"
              onClick={() => { setStep("email"); setCode(""); setError(""); }}
              className="w-full text-xs text-stone-500 hover:text-stone-800 dark:hover:text-stone-200"
            >
              Use a different email
            </button>
          </form>
        )}

        {error && <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
      </div>
    </main>
  );
}
