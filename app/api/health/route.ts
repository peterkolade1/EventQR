import { NextResponse } from "next/server";
import { clerkConfigured } from "@/lib/auth";
import { pool } from "@/lib/db";
import { appleConfig } from "@/lib/wallet/apple";
import { googleConfig } from "@/lib/wallet/google";

export const dynamic = "force-dynamic";

/** Public, secret-free deployment check: booleans only, never values. */
export async function GET() {
  let db = false;
  let migrated = false;
  try {
    await pool.query("select 1");
    db = true;
    const r = await pool.query(
      "select count(*)::int as n from information_schema.tables where table_name in ('events','tickets','scan_log','validators')",
    );
    migrated = r.rows[0].n === 4;
  } catch {
    // reported below as db:false
  }
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const checks = {
    db,
    migrated,
    clerk: clerkConfigured(),
    adminEmails: Boolean(process.env.ADMIN_EMAILS?.trim()),
    appUrlHttps: appUrl.startsWith("https://"),
    appleWallet: appleConfig() !== null,
    googleWallet: googleConfig() !== null,
    email: Boolean(process.env.RESEND_API_KEY),
  };
  const ok = db && migrated && checks.clerk && checks.adminEmails;
  return NextResponse.json({ ok, checks }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
