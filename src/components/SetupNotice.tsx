/** Shown when the Supabase env variables are missing, instead of crashing. */
export function SetupNotice() {
  return (
    <main className="flex flex-1 items-center justify-center px-4">
      <div className="max-w-md rounded-2xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
        <h1 className="text-base font-semibold">Supabase isn&apos;t connected yet</h1>
        <p className="mt-2">
          Copy <code>.env.example</code> to <code>.env.local</code>, fill in your project URL and publishable key, then restart{" "}
          <code>npm run dev</code>. On Vercel, add the same two variables under Project → Settings → Environment Variables.
        </p>
      </div>
    </main>
  );
}
