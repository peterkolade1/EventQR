import { pgTable, uuid, text, timestamp, index, uniqueIndex } from "drizzle-orm/pg-core";

export const events = pgTable("events", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  venue: text("venue").notNull().default(""),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const tickets = pgTable(
  "tickets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    // 128-bit random value that goes in the QR link. Unguessable; this is the credential.
    token: text("token").notNull(),
    attendeeName: text("attendee_name").notNull(),
    email: text("email"),
    phone: text("phone"),
    status: text("status", { enum: ["valid", "used", "void"] }).notNull().default("valid"),
    usedAt: timestamp("used_at", { withTimezone: true }),
    usedBy: text("used_by"),
    usedByLabel: text("used_by_label"),
    emailedAt: timestamp("emailed_at", { withTimezone: true }),
    whatsappSharedAt: timestamp("whatsapp_shared_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("tickets_token_idx").on(t.token), index("tickets_event_idx").on(t.eventId)],
);

export const scanLog = pgTable(
  "scan_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    ticketId: uuid("ticket_id").references(() => tickets.id, { onDelete: "set null" }),
    validatorId: text("validator_id").notNull(),
    validatorLabel: text("validator_label"),
    result: text("result", { enum: ["ok", "already_used", "invalid", "void", "wrong_event"] }).notNull(),
    scannedAt: timestamp("scanned_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("scan_log_event_idx").on(t.eventId, t.scannedAt)],
);

/** Door staff allowed into /validate. Our own record, so it never depends on Clerk metadata. */
export const validators = pgTable("validators", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(), // always stored lowercase
  invitedBy: text("invited_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Ticket = typeof tickets.$inferSelect;
export type EventRow = typeof events.$inferSelect;
