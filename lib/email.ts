import { Resend } from "resend";
import { eq, inArray } from "drizzle-orm";
import { db } from "./db";
import { events, tickets } from "./schema";
import { ticketUrl } from "./ticket";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Emails ticket links in batches of 100. Returns counts; never throws on per-recipient problems. */
export async function emailTickets(ticketIds: string[]) {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) {
    return { sent: 0, skipped: ticketIds.length, error: "Email isn't set up yet: add RESEND_API_KEY on the server and redeploy" };
  }
  const resend = new Resend(key);
  // Render shows env values literally, so quotes typed around the value would break the address.
  const from = (process.env.EMAIL_FROM ?? "").trim().replace(/^["']|["']$/g, "") || "Events <onboarding@resend.dev>";

  const rows = await db
    .select({ t: tickets, e: events })
    .from(tickets)
    .innerJoin(events, eq(events.id, tickets.eventId))
    .where(inArray(tickets.id, ticketIds));
  const sendable = rows.filter((r) => r.t.email && r.t.status !== "void");

  let sent = 0;
  let error: string | undefined;
  for (let i = 0; i < sendable.length; i += 100) {
    const chunk = sendable.slice(i, i + 100);
    const { data, error: err } = await resend.batch.send(
      chunk.map(({ t, e }) => {
        const url = ticketUrl(t.token);
        return {
          from,
          to: t.email!,
          subject: `Your ticket for ${e.name}`,
          text: `Hi ${t.attendeeName},\n\nYour ticket for ${e.name} is ready:\n${url}\n\nShow the QR code at the door. It works once, so please don't share it.`,
          html: `<p>Hi ${esc(t.attendeeName)},</p><p>Your ticket for <b>${esc(e.name)}</b> is ready.</p><p><a href="${url}" style="background:#d1410c;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none">Open my ticket</a></p><p style="color:#64748b;font-size:13px">Show the QR code at the door. It works once, so please don't share it.</p>`,
        };
      }),
    );
    if (err || !data) {
      error = `Resend refused the email: ${err?.message ?? "unknown error"}`;
      continue;
    }
    sent += chunk.length;
    await db.update(tickets).set({ emailedAt: new Date() }).where(inArray(tickets.id, chunk.map((r) => r.t.id)));
  }
  if (!sent && !error) error = "Nothing sent: the guest has no email address, or the ticket is cancelled";
  return { sent, skipped: ticketIds.length - sent, error };
}
