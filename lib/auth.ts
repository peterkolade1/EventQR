import { currentUser } from "@clerk/nextjs/server";
import { db } from "./db";
import { hasValidatorAccess } from "./validators";

export type Role = "admin" | "validator";
export type Staff = { userId: string; role: Role; label: string; email: string | null };

/** anon: not signed in. denied: signed in but has no role here. ok: allowed in. */
export type Access =
  | { kind: "anon" }
  | { kind: "denied"; email: string | null }
  | { kind: "ok"; staff: Staff };

export const clerkConfigured = () =>
  Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY);

const adminEmails = () =>
  (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

/**
 * Looks the user up in Clerk on every call, so removing a validator takes effect on their
 * very next scan (no stale session claims). Fails closed if Clerk isn't configured.
 */
export async function getAccess(): Promise<Access> {
  if (!clerkConfigured()) return { kind: "anon" };
  const user = await currentUser();
  if (!user) return { kind: "anon" };

  // Only verified addresses count, so nobody can claim access by typing someone else's email.
  const verified = user.emailAddresses
    .filter((e) => e.verification?.status === "verified")
    .map((e) => e.emailAddress.toLowerCase());
  const primary = user.primaryEmailAddress?.emailAddress?.toLowerCase() ?? verified[0] ?? null;
  const meta = (user.publicMetadata ?? {}) as { role?: string };

  let role: Role | null = null;
  const admins = adminEmails();
  if (verified.some((e) => admins.includes(e))) role = "admin";
  else if (meta.role === "admin") role = "admin";
  // Validators: our own table is the source of truth; Clerk metadata still honoured for earlier invites.
  else if (meta.role === "validator" || (await hasValidatorAccess(db, verified))) role = "validator";
  if (!role) return { kind: "denied", email: primary };

  const label = [user.firstName, user.lastName].filter(Boolean).join(" ") || primary || user.id;
  return { kind: "ok", staff: { userId: user.id, role, label, email: primary } };
}

export async function getStaff(): Promise<Staff | null> {
  const a = await getAccess();
  return a.kind === "ok" ? a.staff : null;
}
