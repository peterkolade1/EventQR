import QRCode from "qrcode";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { events, tickets } from "./schema";

export const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const ticketUrl = (token: string) => `${appUrl()}/t/${token}`;

export async function getTicketByToken(token: string) {
  const [row] = await db
    .select({ ticket: tickets, event: events })
    .from(tickets)
    .innerJoin(events, eq(events.id, tickets.eventId))
    .where(eq(tickets.token, token))
    .limit(1);
  return row ?? null;
}

export const qrSvg = (token: string) =>
  QRCode.toString(ticketUrl(token), { type: "svg", margin: 1, errorCorrectionLevel: "M" });

// pdf-lib's built-in fonts only cover Latin-1, so strip accents and replace anything else.
const safe = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\x20-\x7e]/g, "?");

export async function ticketPdf(t: { token: string; attendeeName: string }, e: { name: string; venue: string; startsAt: Date | null }) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([420, 600]);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const ink = rgb(0.06, 0.09, 0.16);

  page.drawRectangle({ x: 0, y: 500, width: 420, height: 100, color: ink });
  page.drawText(safe(e.name).slice(0, 34), { x: 28, y: 545, size: 22, font: bold, color: rgb(1, 1, 1) });
  const when = e.startsAt ? e.startsAt.toUTCString().replace(" GMT", " UTC") : "";
  page.drawText(safe([e.venue, when].filter(Boolean).join("  |  ")).slice(0, 60), {
    x: 28, y: 518, size: 10, font, color: rgb(0.8, 0.84, 0.9),
  });

  const png = await QRCode.toBuffer(ticketUrl(t.token), { margin: 1, width: 600, errorCorrectionLevel: "M" });
  const img = await pdf.embedPng(png);
  page.drawImage(img, { x: 60, y: 160, width: 300, height: 300 });

  page.drawText(safe(t.attendeeName).slice(0, 30), { x: 28, y: 120, size: 20, font: bold, color: ink });
  page.drawText("Admit one. Single entry only.", { x: 28, y: 98, size: 11, font, color: rgb(0.35, 0.4, 0.47) });
  page.drawText(`Code ${t.token}`, { x: 28, y: 40, size: 8, font, color: rgb(0.5, 0.55, 0.6) });
  return pdf.save();
}
