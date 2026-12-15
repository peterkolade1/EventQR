import { eq, inArray } from "drizzle-orm";
import type { Db } from "./db";
import { validators } from "./schema";

const norm = (e: string) => e.trim().toLowerCase();

/** Saves the email (idempotent). Returns true if it was newly added. */
export async function addValidator(db: Db, email: string, invitedBy: string | null) {
  const rows = await db
    .insert(validators)
    .values({ email: norm(email), invitedBy })
    .onConflictDoNothing({ target: validators.email })
    .returning({ id: validators.id });
  return rows.length > 0;
}

export async function removeValidatorEmail(db: Db, email: string) {
  await db.delete(validators).where(eq(validators.email, norm(email)));
}

export async function listValidatorRows(db: Db) {
  return db.select().from(validators).orderBy(validators.createdAt);
}

/** True if any of these (verified) emails has been given validator access. */
export async function hasValidatorAccess(db: Db, emails: string[]) {
  const list = emails.map(norm).filter(Boolean);
  if (!list.length) return false;
  const rows = await db.select({ id: validators.id }).from(validators).where(inArray(validators.email, list)).limit(1);
  return rows.length > 0;
}
