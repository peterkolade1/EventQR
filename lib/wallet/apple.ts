import { readFile } from "node:fs/promises";
import path from "node:path";
import { PKPass } from "passkit-generator";
import { ticketUrl } from "../ticket";

export type AppleConfig = {
  passTypeId: string;
  teamId: string;
  wwdr: Buffer;
  signerCert: Buffer;
  signerKey: Buffer;
  passphrase?: string;
};

// PEM files are stored base64-encoded in env vars so they survive being a single line on Render.
const fromB64 = (v: string) => Buffer.from(v, "base64");

export function appleConfig(env: Record<string, string | undefined> = process.env): AppleConfig | null {
  const { APPLE_PASS_TYPE_ID, APPLE_TEAM_ID, APPLE_WWDR_CERT, APPLE_PASS_CERT, APPLE_PASS_KEY } = env;
  if (!APPLE_PASS_TYPE_ID || !APPLE_TEAM_ID || !APPLE_WWDR_CERT || !APPLE_PASS_CERT || !APPLE_PASS_KEY) return null;
  return {
    passTypeId: APPLE_PASS_TYPE_ID,
    teamId: APPLE_TEAM_ID,
    wwdr: fromB64(APPLE_WWDR_CERT),
    signerCert: fromB64(APPLE_PASS_CERT),
    signerKey: fromB64(APPLE_PASS_KEY),
    passphrase: env.APPLE_PASS_KEY_PASSPHRASE || undefined,
  };
}

const ASSETS = ["icon.png", "icon@2x.png", "icon@3x.png", "logo.png", "logo@2x.png"];

async function loadAssets() {
  const dir = path.join(process.cwd(), "wallet-assets");
  const files: Record<string, Buffer> = {};
  for (const name of ASSETS) {
    try {
      files[name] = await readFile(path.join(dir, name));
    } catch {
      // logo is optional; icon.png is checked below
    }
  }
  if (!files["icon.png"]) throw new Error("wallet-assets/icon.png is required");
  return files;
}

type TicketInput = { id: string; token: string; attendeeName: string; status: "valid" | "used" | "void" };
type EventInput = { name: string; venue: string; startsAt: Date | null };

export async function applePass(cfg: AppleConfig, t: TicketInput, e: EventInput): Promise<Buffer> {
  const pass = new PKPass(
    await loadAssets(),
    { wwdr: cfg.wwdr, signerCert: cfg.signerCert, signerKey: cfg.signerKey, signerKeyPassphrase: cfg.passphrase },
    {
      formatVersion: 1,
      passTypeIdentifier: cfg.passTypeId,
      teamIdentifier: cfg.teamId,
      // The ticket row id is stable, so re-downloading replaces the pass instead of duplicating it.
      serialNumber: t.id,
      organizationName: e.name,
      description: `Ticket for ${e.name}`,
      logoText: e.name,
      backgroundColor: "rgb(15, 23, 42)",
      foregroundColor: "rgb(255, 255, 255)",
      labelColor: "rgb(148, 163, 184)",
      ...(e.startsAt ? { relevantDate: e.startsAt.toISOString() } : {}),
      ...(t.status === "void" ? { voided: true } : {}),
    },
  );
  pass.type = "eventTicket";

  pass.primaryFields.push({ key: "event", label: "EVENT", value: e.name });
  pass.secondaryFields.push({ key: "guest", label: "GUEST", value: t.attendeeName });
  if (e.venue) pass.secondaryFields.push({ key: "venue", label: "VENUE", value: e.venue });
  if (e.startsAt) {
    pass.auxiliaryFields.push({
      key: "when",
      label: "DATE (UTC)",
      value: e.startsAt.toISOString(),
      dateStyle: "PKDateStyleMedium",
      timeStyle: "PKDateStyleShort",
      ignoresTimeZone: false,
    });
  }
  pass.auxiliaryFields.push({ key: "admit", label: "ADMIT", value: "One, single entry" });
  pass.backFields.push({
    key: "link",
    label: "Ticket link",
    value: ticketUrl(t.token),
    attributedValue: `<a href="${ticketUrl(t.token)}">Open ticket page</a>`,
  });

  // The QR must carry exactly what the scanner expects: the ticket URL.
  pass.setBarcodes({ format: "PKBarcodeFormatQR", message: ticketUrl(t.token), messageEncoding: "iso-8859-1" });

  return pass.getAsBuffer();
}
