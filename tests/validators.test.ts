import { afterAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db, pool } from "../lib/db";
import { validators } from "../lib/schema";
import { addValidator, hasValidatorAccess, listValidatorRows, removeValidatorEmail } from "../lib/validators";

const email = `test-${Date.now()}@example.com`;

afterAll(async () => {
  await db.delete(validators).where(eq(validators.email, email));
  await pool.end();
});

describe("validators table", () => {
  it("saves the email lowercased and grants access to any case of it", async () => {
    expect(await addValidator(db, ` ${email.toUpperCase()} `, "admin@x.com")).toBe(true);
    const rows = await listValidatorRows(db);
    expect(rows.find((r) => r.email === email)?.invitedBy).toBe("admin@x.com");
    expect(await hasValidatorAccess(db, [email.toUpperCase()])).toBe(true);
    expect(await hasValidatorAccess(db, ["someone-else@example.com", email])).toBe(true);
  });

  it("adding the same email again is harmless", async () => {
    expect(await addValidator(db, email, null)).toBe(false);
    expect((await listValidatorRows(db)).filter((r) => r.email === email)).toHaveLength(1);
  });

  it("denies unknown or empty emails and revokes on removal", async () => {
    expect(await hasValidatorAccess(db, [])).toBe(false);
    expect(await hasValidatorAccess(db, ["nobody@example.com"])).toBe(false);
    await removeValidatorEmail(db, email.toUpperCase());
    expect(await hasValidatorAccess(db, [email])).toBe(false);
  });
});
