"use client";

import { useActionState, useTransition } from "react";
import { addGuest, emailAllPending, emailOne, importGuests, inviteValidator, markWhatsappShared, saveEvent, type FormState } from "./actions";

const btn = "rounded-lg bg-action px-3 py-2 text-sm font-bold text-white hover:bg-action-dark disabled:opacity-50";
const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";

function Msg({ s }: { s: FormState }) {
  if (!s) return null;
  return <p className={`mt-2 text-sm ${s.ok ? "text-emerald-700" : "text-red-700"}`} role="status">{s.message}</p>;
}

export function EventForm({ eventId, defaults }: { eventId: string; defaults: { name: string; venue: string; startsAt: string } }) {
  const [s, act, pending] = useActionState(saveEvent, null);
  return (
    <form action={act} className="grid gap-3 sm:grid-cols-3">
      <input type="hidden" name="eventId" value={eventId} />
      <label className="text-sm">Name<input name="name" required defaultValue={defaults.name} className={input} /></label>
      <label className="text-sm">Venue<input name="venue" defaultValue={defaults.venue} className={input} /></label>
      <label className="text-sm">Starts (UTC)<input name="startsAt" type="datetime-local" defaultValue={defaults.startsAt} className={input} /></label>
      <div className="sm:col-span-3"><button className={btn} disabled={pending}>{pending ? "Saving…" : eventId ? "Save event" : "Create event"}</button><Msg s={s} /></div>
    </form>
  );
}

export function ImportForm({ eventId }: { eventId: string }) {
  const [s, act, pending] = useActionState(importGuests, null);
  return (
    <form action={act}>
      <input type="hidden" name="eventId" value={eventId} />
      <div className="flex flex-wrap items-center gap-3">
        <input type="file" name="file" accept=".csv,text/csv" required className="text-sm" />
        <button className={btn} disabled={pending}>{pending ? "Importing…" : "Import guest list"}</button>
      </div>
      <p className="mt-2 text-xs text-slate-500">Columns: name, email, phone. Duplicates (same email or phone) are skipped.</p>
      <Msg s={s} />
    </form>
  );
}

export function InviteForm() {
  const [s, act, pending] = useActionState(inviteValidator, null);
  return (
    <form action={act}>
      <div className="flex gap-2">
        <input name="email" type="email" required placeholder="validator@email.com" className={input} />
        <button className={btn} disabled={pending}>{pending ? "…" : "Invite"}</button>
      </div>
      <Msg s={s} />
    </form>
  );
}

export function EmailAllButton({ eventId, pending: count }: { eventId: string; pending: number }) {
  const [s, act, pending] = useActionState(async () => emailAllPending(eventId), null);
  return (
    <form action={act}>
      <button className={btn} disabled={pending || count === 0}>
        {pending ? "Sending…" : `Email ${count} unsent`}
      </button>
      <Msg s={s} />
    </form>
  );
}

export function WhatsAppButton({ id, href, shared }: { id: string; href: string | null; shared: boolean }) {
  const [, start] = useTransition();
  if (!href) return <span className="text-xs text-slate-400">no phone</span>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => start(() => markWhatsappShared(id))}
      className={`rounded-md px-2 py-1 text-xs font-medium ${shared ? "bg-slate-100 text-slate-600" : "bg-emerald-600 text-white"}`}
    >
      {shared ? "Link ✓" : "WhatsApp link"}
    </a>
  );
}

export function AddGuestForm({ eventId }: { eventId: string }) {
  const [s, act, pending] = useActionState(addGuest, null);
  // React resets the form after every action; keep what was typed when the add was rejected.
  const v = s && !s.ok ? s.values : undefined;
  return (
    <form action={act} key={s?.ok ? "ok" : "retry"} className="grid gap-3 sm:grid-cols-3">
      <input type="hidden" name="eventId" value={eventId} />
      <label className="text-sm">Name<input name="name" required defaultValue={v?.name} autoComplete="off" className={input} /></label>
      <label className="text-sm">Email<input name="email" type="email" defaultValue={v?.email} autoComplete="off" className={input} /></label>
      <label className="text-sm">Phone (with country code)<input name="phone" type="tel" defaultValue={v?.phone} placeholder="+234 803 123 4567" autoComplete="off" className={input} /></label>
      <div className="sm:col-span-3">
        <button className={btn} disabled={pending}>{pending ? "Adding…" : "Add guest"}</button>
        <span className="ml-3 text-xs text-slate-500">Email or phone is enough. Add both if you have them.</span>
        <Msg s={s} />
      </div>
    </form>
  );
}

export function EmailOneButton({ id, emailed }: { id: string; emailed: boolean }) {
  const [s, act, pending] = useActionState(emailOne, null);
  return (
    <form action={act} className="flex flex-col items-start gap-1">
      <input type="hidden" name="id" value={id} />
      <button disabled={pending} className="rounded-md border border-slate-300 px-2 py-1 text-xs disabled:opacity-50">
        {pending ? "Sending…" : emailed || s?.ok ? "Email ✓" : "Email"}
      </button>
      {s && !s.ok && <span role="alert" className="max-w-56 text-xs text-red-700">{s.message}</span>}
    </form>
  );
}
