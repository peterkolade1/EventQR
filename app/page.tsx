import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold">Event Tickets</h1>
      <p className="text-sm text-slate-600">
        Guests: open the ticket link we sent you by email or WhatsApp.
      </p>
      <Link href="/validate" className="rounded-xl bg-slate-900 px-4 py-3 font-medium text-white">Validator sign in</Link>
      <Link href="/admin" className="text-sm underline">Admin</Link>
    </main>
  );
}
