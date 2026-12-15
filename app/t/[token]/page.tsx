import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { LogoMark } from "../../brand";
import { appleConfig } from "@/lib/wallet/apple";
import { googleConfig } from "@/lib/wallet/google";
import type { Metadata } from "next";
import { getTicketByToken, qrSvg } from "@/lib/ticket";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your ticket", robots: { index: false, follow: false } };

export default async function TicketPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const row = await getTicketByToken(token);
  if (!row) notFound();
  const { ticket, event } = row;
  const svg = await qrSvg(token);
  const inactive = ticket.status !== "valid";
  // Apple Wallet passes only open on Apple devices, so only offer the button there.
  const ua = (await headers()).get("user-agent") ?? "";
  const isApple = /iPhone|iPad|iPod|Macintosh/.test(ua);
  const showApple = appleConfig() !== null && isApple;
  const showGoogle = googleConfig() !== null && !isApple;

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col gap-5 p-5">
      <header className="rounded-2xl bg-ink-deep p-5 text-white">
        <div className="flex items-center justify-between"><p className="text-xs uppercase tracking-widest text-slate-400">Admit one</p><LogoMark size={28} /></div>
        <h1 className="mt-1 text-2xl font-semibold">{event.name}</h1>
        {event.venue && <p className="mt-1 text-sm text-slate-300">{event.venue}</p>}
        {event.startsAt && (
          <p className="text-sm text-slate-300">
            {event.startsAt.toLocaleString("en-GB", { dateStyle: "full", timeStyle: "short", timeZone: "UTC" })} UTC
          </p>
        )}
      </header>

      <section className="rounded-2xl bg-white p-5 text-center shadow-sm ring-1 ring-slate-200">
        <p className="text-lg font-medium">{ticket.attendeeName}</p>
        <div
          className={`mx-auto mt-4 aspect-square w-64 max-w-full ${inactive ? "opacity-20" : ""}`}
          aria-label="Ticket QR code"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        {ticket.status === "used" && (
          <p className="mt-3 rounded-lg bg-amber-50 p-2 text-sm text-amber-800">This ticket has already been used.</p>
        )}
        {ticket.status === "void" && (
          <p className="mt-3 rounded-lg bg-red-50 p-2 text-sm text-red-800">This ticket has been cancelled.</p>
        )}
        <p className="mt-3 break-all font-mono text-[11px] text-slate-400">{token}</p>
      </section>

      {!inactive && showApple && (
        <a
          href={`/t/${token}/wallet/apple`}
          className="flex items-center justify-center gap-2 rounded-xl bg-black px-4 py-3 text-center font-medium text-white"
        >
          <span aria-hidden></span> Add to Apple Wallet
        </a>
      )}
      {!inactive && showGoogle && (
        <a
          href={`/t/${token}/wallet/google`}
          className="rounded-xl bg-black px-4 py-3 text-center font-medium text-white"
        >
          Add to Google Wallet
        </a>
      )}
      {!inactive && (
        <a
          href={`/t/${token}/pdf`}
          className="rounded-xl bg-action px-4 py-3 text-center font-bold text-white"
        >
          Download PDF
        </a>
      )}
      <p className="text-center text-xs text-slate-500">
        Single entry. Don&apos;t share this page: the first scan wins.
      </p>
    </main>
  );
}
