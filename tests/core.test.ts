import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db, pool } from "../lib/db";
import { events, scanLog, tickets } from "../lib/schema";
import { scanTicket } from "../lib/scan";
import { extractToken, newToken } from "../lib/tokens";
import { parseGuestCsv } from "../lib/csv";
import { toWhatsappNumber } from "../lib/phone";

let eventId = "";
let otherEventId = "";

beforeAll(async () => {
  const [e] = await db.insert(events).values({ name: "Test event" }).returning();
  const [o] = await db.insert(events).values({ name: "Other event" }).returning();
  eventId = e.id;
  otherEventId = o.id;
});
afterAll(async () => {
  await db.delete(events).where(eq(events.id, eventId));
  await db.delete(events).where(eq(events.id, otherEventId));
  await pool.end();
});

const v = (id: string) => ({ validatorId: id, validatorLabel: id });
async function mkTicket(status: "valid" | "void" = "valid", ev = eventId) {
  const token = newToken();
  await db.insert(tickets).values({ eventId: ev, token, attendeeName: "Ada Obi", email: "a@b.co", status });
  return token;
}

describe("scanTicket", () => {
  it("admits a valid ticket once, then reports already_used", async () => {
    const token = await mkTicket();
    const first = await scanTicket(db, { token, eventId, ...v("v1") });
    expect(first).toEqual({ result: "ok", name: "Ada Obi" });
    const second = await scanTicket(db, { token, eventId, ...v("v2") });
    expect(second.result).toBe("already_used");
    if (second.result === "already_used") {
      expect(second.usedByLabel).toBe("v1");
      expect(second.usedAt).toBeInstanceOf(Date);
    }
  });

  it("lets exactly one of 25 simultaneous scans win", async () => {
    const token = await mkTicket();
    const results = await Promise.all(
      Array.from({ length: 25 }, (_, i) => scanTicket(db, { token, eventId, ...v(`d${i}`) })),
    );
    expect(results.filter((r) => r.result === "ok")).toHaveLength(1);
    expect(results.filter((r) => r.result === "already_used")).toHaveLength(24);
  });

  it("rejects unknown, void and other-event tickets without consuming them", async () => {
    expect((await scanTicket(db, { token: newToken(), eventId, ...v("v") })).result).toBe("invalid");
    const voided = await mkTicket("void");
    expect((await scanTicket(db, { token: voided, eventId, ...v("v") })).result).toBe("void");
    const foreign = await mkTicket("valid", otherEventId);
    expect((await scanTicket(db, { token: foreign, eventId, ...v("v") })).result).toBe("wrong_event");
    const [row] = await db.select().from(tickets).where(eq(tickets.token, foreign));
    expect(row.status).toBe("valid");
  });

  it("writes every attempt to the scan log", async () => {
    const token = await mkTicket();
    await scanTicket(db, { token, eventId, ...v("log") });
    await scanTicket(db, { token, eventId, ...v("log") });
    const rows = await db.select().from(scanLog).where(eq(scanLog.validatorId, "log"));
    expect(rows.map((r) => r.result).sort()).toEqual(["already_used", "ok"]);
  });
});

describe("extractToken", () => {
  const t = newToken();
  it("reads tokens from URLs and bare codes, rejects junk", () => {
    expect(t).toHaveLength(22);
    expect(extractToken(`https://x.app/t/${t}`)).toBe(t);
    expect(extractToken(`https://x.app/t/${t}?a=1`)).toBe(t);
    expect(extractToken(` ${t} `)).toBe(t);
    expect(extractToken("hello")).toBeNull();
    expect(extractToken("https://x.app/t/short")).toBeNull();
  });
});

describe("parseGuestCsv", () => {
  it("accepts header aliases and reports bad rows", () => {
    const csv = "Full Name,Email Address,Mobile\nAda Obi,ADA@x.com,0803 123 4567\n,b@x.com,\nBen,not-an-email,\nCy,,\nDee,,+44 7700 900123\n";
    const r = parseGuestCsv(csv);
    expect(r.guests).toEqual([
      { name: "Ada Obi", email: "ada@x.com", phone: "0803 123 4567" },
      { name: "Dee", email: null, phone: "+44 7700 900123" },
    ]);
    expect(r.errors).toHaveLength(3);
  });
  it("fails clearly without a name column", () => {
    expect(parseGuestCsv("email\na@b.co\n").errors[0].reason).toMatch(/Name column/);
  });
});

describe("toWhatsappNumber", () => {
  it("normalises local and international formats", () => {
    expect(toWhatsappNumber("0803 123 4567", "234")).toBe("2348031234567");
    expect(toWhatsappNumber("+44 7700 900123", "234")).toBe("447700900123");
    expect(toWhatsappNumber("00447700900123", "")).toBe("447700900123");
    expect(toWhatsappNumber("123", "234")).toBeNull();
    expect(toWhatsappNumber(null)).toBeNull();
  });
});
