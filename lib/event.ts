import { desc, eq, sql } from "drizzle-orm";
import { db } from "./db";
import { events, tickets } from "./schema";

/** Single-event for now: the most recently created event is "the" event. */
export async function getCurrentEvent() {
  const [e] = await db.select().from(events).orderBy(desc(events.createdAt)).limit(1);
  return e ?? null;
}

export async function getStats(eventId: string) {
  const [r] = await db
    .select({
      total: sql<number>`count(*) filter (where ${tickets.status} <> 'void')::int`,
      checkedIn: sql<number>`count(*) filter (where ${tickets.status} = 'used')::int`,
    })
    .from(tickets)
    .where(eq(tickets.eventId, eventId));
  return { total: r?.total ?? 0, checkedIn: r?.checkedIn ?? 0 };
}
