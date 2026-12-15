import { appleConfig, applePass } from "@/lib/wallet/apple";
import { getTicketByToken } from "@/lib/ticket";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const cfg = appleConfig();
  if (!cfg) return new Response("Apple Wallet is not configured", { status: 501 });

  const { token } = await params;
  const row = await getTicketByToken(token);
  // Only live tickets get a pass; a used or cancelled ticket has nothing to add.
  if (!row || row.ticket.status !== "valid") return new Response("Not found", { status: 404 });

  try {
    const buf = await applePass(cfg, row.ticket, row.event);
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/vnd.apple.pkpass",
        "Content-Disposition": 'attachment; filename="ticket.pkpass"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    console.error("apple pass generation failed", err);
    return new Response("Could not create pass", { status: 500 });
  }
}
