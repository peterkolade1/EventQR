import { clerkClient, } from "@clerk/nextjs/server";
import { UserButton } from "@clerk/nextjs";
import { and, asc, desc, eq, ilike, isNotNull, isNull, or, sql } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { clerkConfigured, getAccess } from "@/lib/auth";
import { NoAccess } from "../no-access";
import { Logo } from "../brand";
import { db } from "@/lib/db";
import { getCurrentEvent, getStats } from "@/lib/event";
import { whatsappLink } from "@/lib/phone";
import { scanLog, tickets } from "@/lib/schema";
import { ticketUrl } from "@/lib/ticket";
import { removeValidator, revokeInvitation, setVoid, emailOne } from "./actions";
import { AddGuestForm, EmailAllButton, EventForm, ImportForm, InviteForm, WhatsAppButton } from "./forms";

export const dynamic = "force-dynamic";

const card = "rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200";
const h2 = "mb-3 text-base font-semibold";
const small = "rounded-md border border-slate-300 px-2 py-1 text-xs";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  if (!clerkConfigured()) {
    return <main className="p-8">Clerk is not configured. Add the keys to <code>.env.local</code> and restart.</main>;
  }
  const access = await getAccess();
  if (access.kind === "anon") redirect("/sign-in");
  if (access.kind === "denied") return <NoAccess email={access.email} />;
  if (access.staff.role !== "admin") redirect("/validate");

  const { q } = await searchParams;
  const event = await getCurrentEvent();
  const clerk = await clerkClient();

  // A Clerk hiccup shouldn't take the whole admin page down: show the rest and explain.
  let clerkError: string | null = null;
  let validators: Awaited<ReturnType<typeof clerk.users.getUserList>>["data"] = [];
  let invites: Awaited<ReturnType<typeof clerk.invitations.getInvitationList>>["data"] = [];
  try {
    const [users, inv] = await Promise.all([
      clerk.users.getUserList({ limit: 200 }),
      clerk.invitations.getInvitationList({ status: "pending", limit: 100 }),
    ]);
    validators = users.data.filter((u) => (u.publicMetadata as { role?: string })?.role === "validator");
    invites = inv.data;
  } catch (e) {
    console.error("admin: clerk lookup failed", e);
    clerkError = e instanceof Error ? e.message : "Unknown Clerk error";
  }

  const startsAt = event?.startsAt ? event.startsAt.toISOString().slice(0, 16) : "";

  let guests: (typeof tickets.$inferSelect)[] = [];
  let stats = { total: 0, checkedIn: 0 };
  let unsent = 0;
  let recent: (typeof scanLog.$inferSelect)[] = [];
  if (event) {
    const like = q ? `%${q.replace(/[%_]/g, "")}%` : null;
    guests = await db
      .select()
      .from(tickets)
      .where(
        and(
          eq(tickets.eventId, event.id),
          like ? or(ilike(tickets.attendeeName, like), ilike(tickets.email, like), ilike(tickets.phone, like)) : undefined,
        ),
      )
      .orderBy(asc(tickets.attendeeName));
    stats = await getStats(event.id);
    const [{ n }] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(tickets)
      .where(and(eq(tickets.eventId, event.id), eq(tickets.status, "valid"), isNull(tickets.emailedAt), isNotNull(tickets.email)));
    unsent = n;
    recent = await db.select().from(scanLog).where(eq(scanLog.eventId, event.id)).orderBy(desc(scanLog.scannedAt)).limit(15);
  }

  return (
    <main className="mx-auto w-full max-w-5xl space-y-5 p-4 sm:p-6">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3"><Logo href="/admin" /><span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-bold text-action">Admin</span></div>
        <div className="flex items-center gap-4">
          <Link href="/validate" className="text-sm underline">Open scanner</Link>
          <UserButton />
        </div>
      </header>

      <section className={card}>
        <h2 className={h2}>Event</h2>
        <EventForm defaults={{ name: event?.name ?? "", venue: event?.venue ?? "", startsAt }} />
      </section>

      {event && (
        <>
          <section className="grid grid-cols-3 gap-3">
            {[["Guests", stats.total], ["Checked in", stats.checkedIn], ["Still to arrive", stats.total - stats.checkedIn]].map(([l, v]) => (
              <div key={l as string} className={card}>
                <p className="text-xs text-slate-500">{l}</p>
                <p className="text-3xl font-semibold">{v}</p>
              </div>
            ))}
          </section>

          <section className={card}>
            <h2 className={h2}>Add a guest</h2>
            <AddGuestForm />
          </section>

          <section className={card}>
            <h2 className={h2}>Import a guest list</h2>
            <ImportForm />
          </section>

          <section className={card}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold">Guests ({guests.length})</h2>
              <div className="flex flex-wrap items-start gap-3">
                <form className="flex gap-2"><input name="q" defaultValue={q} placeholder="Search" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" /></form>
                <EmailAllButton pending={unsent} />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-slate-500"><tr><th className="py-2">Name</th><th>Contact</th><th>Status</th><th>Send</th><th /></tr></thead>
                <tbody>
                  {guests.map((g) => {
                    const msg = `Hi ${g.attendeeName.split(" ")[0]}, here is your ticket for ${event.name}: ${ticketUrl(g.token)}\n\nShow the QR code at the door. It works once, so please don't share it.`;
                    return (
                      <tr key={g.id} className="border-t border-slate-100 align-middle">
                        <td className="py-2 pr-3 font-medium">{g.attendeeName}</td>
                        <td className="pr-3 text-slate-600">{g.email}<br />{g.phone}</td>
                        <td className="pr-3">
                          <span className={`rounded-full px-2 py-0.5 text-xs ${g.status === "used" ? "bg-emerald-100 text-emerald-800" : g.status === "void" ? "bg-red-100 text-red-800" : "bg-slate-100 text-slate-700"}`}>
                            {g.status === "used" ? "checked in" : g.status}
                          </span>
                        </td>
                        <td className="pr-3">
                          <div className="flex items-center gap-2">
                            <WhatsAppButton id={g.id} href={whatsappLink(g.phone, msg)} shared={!!g.whatsappSharedAt} />
                            {g.email && (
                              <form action={emailOne}><input type="hidden" name="id" value={g.id} /><button className={small}>{g.emailedAt ? "Email ✓" : "Email"}</button></form>
                            )}
                            <Link href={`/t/${g.token}`} target="_blank" className="text-xs underline">Ticket</Link>
                          </div>
                        </td>
                        <td>
                          {g.status !== "used" && (
                            <form action={setVoid}>
                              <input type="hidden" name="id" value={g.id} />
                              <input type="hidden" name="void" value={g.status === "void" ? "0" : "1"} />
                              <button className={small}>{g.status === "void" ? "Restore" : "Void"}</button>
                            </form>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {guests.length === 0 && <p className="py-6 text-center text-sm text-slate-500">No guests yet. Import a CSV above.</p>}
            </div>
          </section>

          <section className={card}>
            <h2 className={h2}>Recent scans</h2>
            <ul className="space-y-1 text-sm">
              {recent.map((r) => (
                <li key={r.id} className="flex justify-between text-slate-600">
                  <span>{r.result} · {r.validatorLabel}</span>
                  <time>{r.scannedAt.toISOString().slice(11, 19)} UTC</time>
                </li>
              ))}
              {recent.length === 0 && <li className="text-slate-500">No scans yet.</li>}
            </ul>
          </section>
        </>
      )}

      <section className={card}>
        <h2 className={h2}>Validators</h2>
        {clerkError && (
          <p className="mb-3 rounded-lg bg-red-50 p-2 text-sm text-red-800">Couldn&apos;t load validators from Clerk: {clerkError}</p>
        )}
        <InviteForm />
        <ul className="mt-4 divide-y divide-slate-100 text-sm">
          {validators.map((u) => (
            <li key={u.id} className="flex items-center justify-between py-2">
              <span>{[u.firstName, u.lastName].filter(Boolean).join(" ") || u.primaryEmailAddress?.emailAddress}<span className="ml-2 text-slate-500">{u.primaryEmailAddress?.emailAddress}</span></span>
              <form action={removeValidator}><input type="hidden" name="userId" value={u.id} /><button className={small}>Remove access</button></form>
            </li>
          ))}
          {invites.map((i) => (
            <li key={i.id} className="flex items-center justify-between py-2 text-slate-500">
              <span>{i.emailAddress} (invited)</span>
              <form action={revokeInvitation}><input type="hidden" name="id" value={i.id} /><button className={small}>Revoke</button></form>
            </li>
          ))}
          {validators.length + invites.length === 0 && <li className="py-2 text-slate-500">No validators yet.</li>}
        </ul>
      </section>
    </main>
  );
}
