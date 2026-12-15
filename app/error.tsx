"use client";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-3 p-6 text-center">
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="text-sm text-slate-600">
        Try again. If it keeps happening, check <code>/api/health</code> and the server logs
        {error.digest ? <> for error <code>{error.digest}</code></> : null}.
      </p>
      <button onClick={reset} className="rounded-xl bg-slate-900 px-4 py-3 font-medium text-white">Try again</button>
    </main>
  );
}
