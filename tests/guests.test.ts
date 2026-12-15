import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db, pool } from "../lib/db";
import { insertGuests, validateManualGuest } from "../lib/guests";
import { events, tickets } from "../lib/schema";

describe("validateManualGuest", () => {
  it("accepts email only, phone only, or both, and normalises", () => {
    expect(validateManualGuest({ name: " Ada ", email: " ADA@X.com ", phone: "" })).toEqual({
      ok: true,
      guest: { name: "Ada", email: "ada@x.com", phone: null },
    });
    expect(validateManualGuest({ name: "Ben", email: "", phone: "+44 7700 900123" })).toEqual({
      ok: true,
      guest: { name: "Ben", email: null, phone: "+44 7700 900123" },
    });
    expect(validateManualGuest({ name: "Cy", email: "c@x.com", phone: "+234 803 123 4567" }).ok).toBe(true);
  });

  it("rejects missing name, missing contact, bad email and bad phone with clear messages", () => {
    const err = (i: { name: string; email: string; phone: string }) => {
      const r = validateManualGuest(i);
      return r.ok ? null : r.error;
    };
    expect(err({ name: "", email: "a@b.co", phone: "" })).toMatch(/name/i);
    expect(err({ name: "A", email: "", phone: "" })).toMatch(/email or a phone/i);
    expect(err({ name: "A", email: "nope", phone: "" })).toMatch(/email/i);
    expect(err({ name: "A", email: "", phone: "12" })).toMatch(/country code/i);
  });
});

describe("insertGuests", () => {
  let eventId = "";
  beforeAll(async () => {
    const [e] = await db.insert(events).values({ name: "Guests test" }).returning();
    eventId = e.id;
  });
  afterAll(async () => {
    await db.delete(events).where(eq(events.id, eventId));
    await pool.end();
  });

  it("adds a guest, then refuses the same email or the same phone in a different format", async () => {
    const a = await insertGuests(db, eventId, [{ name: "Ada", email: "ada@x.com", phone: "+234 803 123 4567" }]);
    expect(a).toEqual({ created: 1, duplicates: 0 });

    const sameEmail = await insertGuests(db, eventId, [{ name: "Ada Again", email: "ada@x.com", phone: null }]);
    expect(sameEmail).toEqual({ created: 0, duplicates: 1 });

    const samePhone = await insertGuests(db, eventId, [{ name: "Ada Phone", email: null, phone: "2348031234567" }]);
    expect(samePhone).toEqual({ created: 0, duplicates: 1 });

    const rows = await db.select().from(tickets).where(eq(tickets.eventId, eventId));
    expect(rows).toHaveLength(1);
    expect(rows[0].token).toHaveLength(22);
  });

  it("dedupes repeats inside one batch", async () => {
    const r = await insertGuests(db, eventId, [
      { name: "Ben", email: "ben@x.com", phone: null },
      { name: "Ben 2", email: "ben@x.com", phone: null },
    ]);
    expect(r).toEqual({ created: 1, duplicates: 1 });
  });
});
