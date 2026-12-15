import { and, eq, sql } from "drizzle-orm";
import type { Db } from "./db";
import { scanLog, tickets } from "./schema";

export type ScanOutcome =
  | { result: "ok"; name: string }
  | { result: "already_used"; name: string; usedAt: Date | null; usedByLabel: string | null }
  | { result: "void"; name: string }
  | { result: "wrong_event" }
  | { result: "invalid" };

export async function scanTicket(
  db: Db,
  p: { token: string; eventId: string; validatorId: string; validatorLabel: string },
): Promise<ScanOutcome> {
  return db.transaction(async (tx) => {
    const log = (result: ScanOutcome["result"], ticketId: string | null) =>
      tx.insert(scanLog).values({
        eventId: p.eventId,
        ticketId,
        validatorId: p.validatorId,
        validatorLabel: p.validatorLabel,
        result,
      });

    // One atomic statement: only one scanner can ever flip valid -> used.
    const [won] = await tx
      .update(tickets)
      .set({ status: "used", usedAt: sql`now()`, usedBy: p.validatorId, usedByLabel: p.validatorLabel })
      .where(and(eq(tickets.token, p.token), eq(tickets.eventId, p.eventId), eq(tickets.status, "valid")))
      .returning({ id: tickets.id, name: tickets.attendeeName });
    if (won) {
      await log("ok", won.id);
      return { result: "ok", name: won.name };
    }

    const [t] = await tx.select().from(tickets).where(eq(tickets.token, p.token)).limit(1);
    if (!t) {
      await log("invalid", null);
      return { result: "invalid" };
    }
    if (t.eventId !== p.eventId) {
      await log("wrong_event", t.id);
      return { result: "wrong_event" };
    }
    if (t.status === "void") {
      await log("void", t.id);
      return { result: "void", name: t.attendeeName };
    }
    await log("already_used", t.id);
    return { result: "already_used", name: t.attendeeName, usedAt: t.usedAt, usedByLabel: t.usedByLabel };
  });
}
