"use server";

import { clerkClient } from "@clerk/nextjs/server";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getStaff } from "@/lib/auth";
import { parseGuestCsv } from "@/lib/csv";
import { db } from "@/lib/db";
import { emailTickets } from "@/lib/email";
import { getCurrentEvent } from "@/lib/event";
import { toWhatsappNumber } from "@/lib/phone";
import { events, tickets } from "@/lib/schema";
import { appUrl } from "@/lib/ticket";
import { newToken } from "@/lib/tokens";

export type FormState = { ok: boolean; message: string } | null;

async function requireAdmin() {
  const staff = await getStaff();
  if (!staff || staff.role !== "admin") throw new Error("Admins only");
  return staff;
}
const refresh = () => revalidatePath("/admin");

export async function saveEvent(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = z
    .object({ name: z.string().trim().min(1, "Name is required"), venue: z.string().trim(), startsAt: z.string() })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const startsAt = parsed.data.startsAt ? new Date(parsed.data.startsAt + "Z") : null;
  if (startsAt && Number.isNaN(startsAt.getTime())) return { ok: false, message: "Invalid date" };
  const current = await getCurrentEvent();
  const values = { name: parsed.data.name, venue: parsed.data.venue, startsAt };
  if (current) await db.update(events).set(values).where(eq(events.id, current.id));
  else await db.insert(events).values(values);
  refresh();
  return { ok: true, message: "Event saved" };
}

export async function importGuests(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const event = await getCurrentEvent();
  if (!event) return { ok: false, message: "Create the event first" };
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Choose a CSV file" };
  if (file.size > 2_000_000) return { ok: false, message: "File too large (2 MB max)" };

  const { guests, errors } = parseGuestCsv(await file.text());
  const existing = await db.select({ email: tickets.email, phone: tickets.phone }).from(tickets).where(eq(tickets.eventId, event.id));
  const seenEmail = new Set(existing.map((r) => r.email).filter(Boolean));
  const seenPhone = new Set(existing.map((r) => toWhatsappNumber(r.phone)).filter(Boolean));

  const fresh: (typeof tickets.$inferInsert)[] = [];
  let dupes = 0;
  for (const g of guests) {
    const ph = toWhatsappNumber(g.phone);
    if ((g.email && seenEmail.has(g.email)) || (ph && seenPhone.has(ph))) {
      dupes++;
      continue;
    }
    if (g.email) seenEmail.add(g.email);
    if (ph) seenPhone.add(ph);
    fresh.push({ eventId: event.id, token: newToken(), attendeeName: g.name, email: g.email, phone: g.phone });
  }
  for (let i = 0; i < fresh.length; i += 500) await db.insert(tickets).values(fresh.slice(i, i + 500));
  refresh();

  const bad = errors.slice(0, 5).map((e) => `line ${e.line}: ${e.reason}`).join("; ");
  return {
    ok: errors.length === 0,
    message: `${fresh.length} tickets created, ${dupes} duplicates skipped, ${errors.length} rows rejected${bad ? ` (${bad}${errors.length > 5 ? "…" : ""})` : ""}`,
  };
}

const idSchema = z.string().uuid();

export async function setVoid(fd: FormData) {
  await requireAdmin();
  const id = idSchema.parse(fd.get("id"));
  const makeVoid = fd.get("void") === "1";
  if (makeVoid) await db.update(tickets).set({ status: "void" }).where(eq(tickets.id, id));
  // Restoring only re-opens a ticket that was never scanned.
  else await db.update(tickets).set({ status: "valid" }).where(and(eq(tickets.id, id), eq(tickets.status, "void"), isNull(tickets.usedAt)));
  refresh();
}

export async function markWhatsappShared(id: string) {
  await requireAdmin();
  await db.update(tickets).set({ whatsappSharedAt: new Date() }).where(eq(tickets.id, idSchema.parse(id)));
  refresh();
}

export async function emailOne(fd: FormData) {
  await requireAdmin();
  await emailTickets([idSchema.parse(fd.get("id"))]);
  refresh();
}

export async function emailAllPending(): Promise<FormState> {
  await requireAdmin();
  const event = await getCurrentEvent();
  if (!event) return { ok: false, message: "No event" };
  const pending = await db
    .select({ id: tickets.id })
    .from(tickets)
    .where(and(eq(tickets.eventId, event.id), eq(tickets.status, "valid"), isNull(tickets.emailedAt)));
  const r = await emailTickets(pending.map((p) => p.id));
  refresh();
  return { ok: !r.error, message: r.error ? `Sent ${r.sent}. ${r.error}` : `Emailed ${r.sent} guests` };
}

// ---- validators (stored as Clerk publicMetadata.role) ----

export async function inviteValidator(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = z.string().trim().toLowerCase().email().safeParse(fd.get("email"));
  if (!parsed.success) return { ok: false, message: "Enter a valid email" };
  const email = parsed.data;
  const clerk = await clerkClient();
  try {
    const existing = await clerk.users.getUserList({ emailAddress: [email] });
    if (existing.data[0]) {
      await clerk.users.updateUserMetadata(existing.data[0].id, { publicMetadata: { role: "validator" } });
      refresh();
      return { ok: true, message: `${email} already had an account and is now a validator` };
    }
    await clerk.invitations.createInvitation({
      emailAddress: email,
      publicMetadata: { role: "validator" },
      redirectUrl: `${appUrl()}/validate`,
    });
    refresh();
    return { ok: true, message: `Invitation sent to ${email}` };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Could not invite" };
  }
}

export async function removeValidator(fd: FormData) {
  const me = await requireAdmin();
  const userId = z.string().min(1).parse(fd.get("userId"));
  if (userId === me.userId) return;
  const clerk = await clerkClient();
  await clerk.users.updateUserMetadata(userId, { publicMetadata: { role: null } });
  refresh();
}

export async function revokeInvitation(fd: FormData) {
  await requireAdmin();
  const clerk = await clerkClient();
  await clerk.invitations.revokeInvitation(z.string().min(1).parse(fd.get("id")));
  refresh();
}
