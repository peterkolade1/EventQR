import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";

const send = vi.fn();
vi.mock("resend", () => ({ Resend: class { batch = { send }; } }));

import { db, pool } from "../lib/db";
import { emailTickets } from "../lib/email";
import { events, tickets } from "../lib/schema";
import { newToken } from "../lib/tokens";

let eventId = "";
let withEmail = "";
let noEmail = "";

beforeAll(async () => {
  const [e] = await db.insert(events).values({ name: "Email test" }).returning();
  eventId = e.id;
  const [a] = await db.insert(tickets).values({ eventId, token: newToken(), attendeeName: "Ada", email: "ada@x.com" }).returning();
  const [b] = await db.insert(tickets).values({ eventId, token: newToken(), attendeeName: "Phone Only", phone: "+2348031234567" }).returning();
  withEmail = a.id;
  noEmail = b.id;
});
afterAll(async () => {
  await db.delete(events).where(eq(events.id, eventId));
  await pool.end();
});
beforeEach(async () => {
  send.mockReset();
  process.env.RESEND_API_KEY = "re_test";
  process.env.EMAIL_FROM = '"Events <tickets@example.com>"';
  await db.update(tickets).set({ emailedAt: null }).where(eq(tickets.eventId, eventId));
});

const emailedAt = async (id: string) => (await db.select().from(tickets).where(eq(tickets.id, id)))[0].emailedAt;

describe("emailTickets", () => {
  it("says what to fix when the API key is missing", async () => {
    delete process.env.RESEND_API_KEY;
    const r = await emailTickets([withEmail]);
    expect(r.sent).toBe(0);
    expect(r.error).toMatch(/RESEND_API_KEY/);
    expect(send).not.toHaveBeenCalled();
  });

  it("sends the ticket link, strips quotes from EMAIL_FROM, and marks the ticket emailed", async () => {
    send.mockResolvedValue({ data: { data: [{ id: "1" }] }, error: null });
    const r = await emailTickets([withEmail]);
    expect(r).toMatchObject({ sent: 1, error: undefined });
    const msg = send.mock.calls[0][0][0];
    expect(msg.from).toBe("Events <tickets@example.com>");
    expect(msg.to).toBe("ada@x.com");
    expect(msg.text).toContain("/t/");
    expect(await emailedAt(withEmail)).toBeInstanceOf(Date);
  });

  it("surfaces Resend's reason and leaves the ticket unmarked when sending fails", async () => {
    send.mockResolvedValue({ data: null, error: { message: "The example.com domain is not verified" } });
    const r = await emailTickets([withEmail]);
    expect(r.sent).toBe(0);
    expect(r.error).toMatch(/not verified/);
    expect(await emailedAt(withEmail)).toBeNull();
  });

  it("explains a guest who has no email address", async () => {
    const r = await emailTickets([noEmail]);
    expect(r.sent).toBe(0);
    expect(r.error).toMatch(/no email address/i);
    expect(send).not.toHaveBeenCalled();
  });
});
