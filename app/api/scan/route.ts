import { NextResponse } from "next/server";
import { z } from "zod";
import { getStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { getEvent, getStats } from "@/lib/event";
import { scanTicket } from "@/lib/scan";
import { extractToken } from "@/lib/tokens";

export const dynamic = "force-dynamic";

const body = z.object({ code: z.string().min(1).max(500), eventId: z.string().uuid().optional() });

export async function POST(req: Request) {
  const staff = await getStaff();
  if (!staff) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  // The scanner names the event on its screen, so tickets are checked against that one.
  const event = await getEvent(parsed.data.eventId);
  if (!event) return NextResponse.json({ error: "no_event" }, { status: 409 });

  const token = extractToken(parsed.data.code);
  // Not one of our QR codes at all: report invalid without touching the DB.
  const outcome = token
    ? await scanTicket(db, { token, eventId: event.id, validatorId: staff.userId, validatorLabel: staff.label })
    : { result: "invalid" as const };

  return NextResponse.json({ ...outcome, stats: await getStats(event.id) });
}
