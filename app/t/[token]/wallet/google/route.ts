import { getTicketByToken } from "@/lib/ticket";
import { googleConfig, googleSaveUrl } from "@/lib/wallet/google";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const cfg = googleConfig();
  if (!cfg) return new Response("Google Wallet is not configured", { status: 501 });

  const { token } = await params;
  const row = await getTicketByToken(token);
  if (!row || row.ticket.status !== "valid") return new Response("Not found", { status: 404 });

  try {
    const url = googleSaveUrl(cfg, row.ticket, row.event);
    return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "private, no-store" } });
  } catch (err) {
    console.error("google wallet link failed", err);
    return new Response("Could not create pass", { status: 500 });
  }
}
