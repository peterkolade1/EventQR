import { eq } from "drizzle-orm";
import { z } from "zod";
import type { GuestRow } from "./csv";
import type { Db } from "./db";
import { toWhatsappNumber } from "./phone";
import { tickets } from "./schema";
import { newToken } from "./tokens";

/**
 * Inserts guests as tickets, skipping anyone whose email or phone is already on the list
 * (or repeated within the batch). Shared by the CSV import and the manual add form.
 */
export async function insertGuests(db: Db, eventId: string, guests: GuestRow[]) {
  const existing = await db.select({ email: tickets.email, phone: tickets.phone }).from(tickets).where(eq(tickets.eventId, eventId));
  const seenEmail = new Set(existing.map((r) => r.email).filter(Boolean));
  const seenPhone = new Set(existing.map((r) => toWhatsappNumber(r.phone)).filter(Boolean));

  const fresh: (typeof tickets.$inferInsert)[] = [];
  let duplicates = 0;
  for (const g of guests) {
    const ph = toWhatsappNumber(g.phone);
    if ((g.email && seenEmail.has(g.email)) || (ph && seenPhone.has(ph))) {
      duplicates++;
      continue;
    }
    if (g.email) seenEmail.add(g.email);
    if (ph) seenPhone.add(ph);
    fresh.push({ eventId, token: newToken(), attendeeName: g.name, email: g.email, phone: g.phone });
  }
  for (let i = 0; i < fresh.length; i += 500) await db.insert(tickets).values(fresh.slice(i, i + 500));
  return { created: fresh.length, duplicates };
}

const emailSchema = z.string().email();

/** Stricter than the CSV path: a typed-in phone must be usable for a WhatsApp link. */
export function validateManualGuest(input: { name: string; email: string; phone: string }):
  | { ok: true; guest: GuestRow }
  | { ok: false; error: string } {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const phone = input.phone.trim();
  if (!name) return { ok: false, error: "Enter the guest's name" };
  if (!email && !phone) return { ok: false, error: "Enter an email or a phone number" };
  if (email && !emailSchema.safeParse(email).success) return { ok: false, error: "That email doesn't look right" };
  if (phone && !toWhatsappNumber(phone)) {
    return { ok: false, error: "That phone number doesn't look right. Include the country code, e.g. +234 803 123 4567" };
  }
  return { ok: true, guest: { name, email: email || null, phone: phone || null } };
}
