import { currentUser } from "@clerk/nextjs/server";

export type Role = "admin" | "validator";
export type Staff = { userId: string; role: Role; label: string; email: string | null };

export const clerkConfigured = () =>
  Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY);

const adminEmails = () =>
  (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

/**
 * Looks the user up in Clerk on every call, so removing a validator takes effect on their
 * very next scan (no stale session claims). Fails closed if Clerk isn't configured.
 */
export async function getStaff(): Promise<Staff | null> {
  if (!clerkConfigured()) return null;
  const user = await currentUser();
  if (!user) return null;
  const email = user.primaryEmailAddress?.emailAddress?.toLowerCase() ?? null;
  const meta = (user.publicMetadata ?? {}) as { role?: string };
  let role: Role | null = null;
  if (email && adminEmails().includes(email)) role = "admin";
  else if (meta.role === "admin" || meta.role === "validator") role = meta.role;
  if (!role) return null;
  const label = [user.firstName, user.lastName].filter(Boolean).join(" ") || email || user.id;
  return { userId: user.id, role, label, email };
}
