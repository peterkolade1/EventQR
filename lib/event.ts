import { desc, eq, sql } from "drizzle-orm";
import { db } from "./db";
import { pickDefaultEvent } from "./event-pick";
import { events, tickets } from "./schema";

export async function listEvents() {
  return db.select().from(events).orderBy(desc(events.createdAt));
}

/**
 * The event with this id, or the default one when no id is given.
 * An id that doesn't exist returns null, so writes never land on a different event by accident.
 */
export async function getEvent(id?: string | null) {
  const list = await listEvents();
  if (id) return list.find((e) => e.id === id) ?? null;
  return pickDefaultEvent(list);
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
