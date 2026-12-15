import { createSign } from "node:crypto";
import { appUrl, ticketUrl } from "../ticket";

export type GoogleConfig = { issuerId: string; clientEmail: string; privateKey: string };

type Env = Record<string, string | undefined>;

/**
 * GOOGLE_WALLET_ISSUER_ID: numeric Issuer ID from pay.google.com/business/console
 * GOOGLE_WALLET_SERVICE_ACCOUNT: the service-account key JSON file, base64-encoded on one line
 */
export function googleConfig(env: Env = process.env): GoogleConfig | null {
  const { GOOGLE_WALLET_ISSUER_ID: issuerId, GOOGLE_WALLET_SERVICE_ACCOUNT: raw } = env;
  if (!issuerId || !raw) return null;
  try {
    const key = JSON.parse(Buffer.from(raw, "base64").toString("utf8")) as { client_email?: string; private_key?: string };
    if (!key.client_email || !key.private_key) return null;
    return { issuerId, clientEmail: key.client_email, privateKey: key.private_key };
  } catch {
    return null;
  }
}

const b64url = (v: string | Buffer) => Buffer.from(v).toString("base64url");
const lv = (value: string) => ({ defaultValue: { language: "en-US", value } });

type TicketInput = { id: string; token: string; attendeeName: string };
type EventInput = { id: string; name: string; venue: string; startsAt: Date | null };

// Google caps a save link at 1800 characters; we sign class + object inline, so keep long text bounded.
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

export function googleSaveUrl(cfg: GoogleConfig, t: TicketInput, e: EventInput): string {
  const classId = `${cfg.issuerId}.e_${e.id.replace(/-/g, "").slice(0, 12)}`;
  const objectId = `${cfg.issuerId}.t_${t.token}`;
  const eventName = clip(e.name, 32);

  const eventTicketClass = {
    id: classId,
    issuerName: eventName,
    eventName: lv(eventName),
    reviewStatus: "UNDER_REVIEW",
    hexBackgroundColor: "#0f172a",
    logo: { sourceUri: { uri: `${appUrl()}/icon-512.png` } },
    ...(e.venue ? { venue: { name: lv(clip(e.venue, 32)), address: lv(clip(e.venue, 32)) } } : {}),
    ...(e.startsAt ? { dateTime: { start: e.startsAt.toISOString().replace(/\.\d{3}Z$/, "Z") } } : {}),
  };

  const eventTicketObject = {
    id: objectId,
    classId,
    state: "ACTIVE",
    ticketHolderName: clip(t.attendeeName, 32),
    // Same payload as the PDF and Apple pass, so the scanner treats all three identically.
    barcode: { type: "QR_CODE", value: ticketUrl(t.token) },
  };

  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const body = b64url(
    JSON.stringify({
      iss: cfg.clientEmail,
      aud: "google",
      typ: "savetowallet",
      iat: Math.floor(Date.now() / 1000),
      origins: [appUrl()],
      payload: { eventTicketClasses: [eventTicketClass], eventTicketObjects: [eventTicketObject] },
    }),
  );
  const sig = createSign("RSA-SHA256").update(`${header}.${body}`).sign(cfg.privateKey).toString("base64url");
  return `https://pay.google.com/gp/v/save/${header}.${body}.${sig}`;
}
