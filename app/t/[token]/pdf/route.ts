import { getTicketByToken, ticketPdf } from "@/lib/ticket";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const row = await getTicketByToken(token);
  if (!row || row.ticket.status === "void") return new Response("Not found", { status: 404 });
  const bytes = await ticketPdf(row.ticket, row.event);
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="ticket.pdf"',
      "Cache-Control": "private, no-store",
    },
  });
}
