import { clerkClient, } from "@clerk/nextjs/server";
import { and, asc, desc, eq, ilike, isNotNull, isNull, or, sql } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { clerkConfigured, getAccess } from "@/lib/auth";
import { NoAccess } from "../no-access";
import { Logo } from "../brand";
import { SignOut } from "../sign-out";
import { db } from "@/lib/db";
import { getCurrentEvent, getStats } from "@/lib/event";
import { whatsappLink } from "@/lib/phone";
import { scanLog, tickets } from "@/lib/schema";
import { listValidatorRows } from "@/lib/validators";
import { ticketUrl } from "@/lib/ticket";
import { removeValidator, setVoid, emailOne } from "./actions";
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

  // Our table is the list of record. Clerk only tells us whether each person has signed up yet,
  // and a Clerk hiccup shouldn't take the whole admin page down.
  const rows = await listValidatorRows(db);
  let clerkError: string | null = null;
  const signedUp = new Set<string>();
  const legacy: string[] = []; // invited before we kept our own list: role lives only in Clerk metadata
  try {
    const users = await clerk.users.getUserList({ limit: 200 });
    const known = new Set(rows.map((r) => r.email));
    for (const u of users.data) {
      const emails = u.emailAddresses.map((e) => e.emailAddress.toLowerCase());
      emails.forEach((e) => signedUp.add(e));
      const isValidator = (u.publicMetadata as { role?: string })?.role === "validator";
      if (isValidator && !emails.some((e) => known.has(e)) && emails[0]) legacy.push(emails[0]);
    }
  } catch (e) {
    console.error("admin: clerk lookup failed", e);
    clerkError = e instanceof Error ? e.message : "Unknown Clerk error";
  }
  const validatorList = [
    ...rows.map((r) => ({ email: r.email, active: signedUp.has(r.email) })),
    ...legacy.map((email) => ({ email, active: true })),
  ];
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
          <SignOut />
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
                            <Link href={`/t/${g.token}`} target="_blank" className="text-xs underline">View QR</Link>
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
          <p className="mb-3 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">
            Couldn&apos;t check sign-up status with Clerk ({clerkError}). The list below is still accurate.
          </p>
        )}
        <InviteForm />
        <ul className="mt-4 divide-y divide-slate-100 text-sm">
          {validatorList.map((v) => (
            <li key={v.email} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0 truncate">{v.email}</span>
              <span className="flex shrink-0 items-center gap-3">
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${v.active ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                  {v.active ? "Signed up" : "Invited"}
                </span>
                <form action={removeValidator}><input type="hidden" name="email" value={v.email} /><button className={small}>Remove</button></form>
              </span>
            </li>
          ))}
          {validatorList.length === 0 && <li className="py-2 text-slate-500">No validators yet.</li>}
        </ul>
      </section>
    </main>
  );
}
