import { createPublicKey, createVerify, generateKeyPairSync } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { googleConfig, googleSaveUrl } from "../lib/wallet/google";
import { newToken } from "../lib/tokens";

let env: Record<string, string>;
let publicPem: string;

beforeAll(() => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  publicPem = publicKey.export({ type: "spki", format: "pem" }).toString();
  const json = {
    client_email: "wallet@test-project.iam.gserviceaccount.com",
    private_key: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
  };
  env = {
    GOOGLE_WALLET_ISSUER_ID: "3388000000012345678",
    GOOGLE_WALLET_SERVICE_ACCOUNT: Buffer.from(JSON.stringify(json)).toString("base64"),
  };
});

const decode = (url: string) => {
  const jwt = url.replace("https://pay.google.com/gp/v/save/", "");
  const [h, b, s] = jwt.split(".");
  return { h, b, s, payload: JSON.parse(Buffer.from(b, "base64url").toString()) };
};

describe("google wallet link", () => {
  it("is not configured without valid env", () => {
    expect(googleConfig({})).toBeNull();
    expect(googleConfig({ ...env, GOOGLE_WALLET_SERVICE_ACCOUNT: "not-base64-json" })).toBeNull();
  });

  it("signs a save link whose barcode is the ticket URL", () => {
    const token = newToken();
    const url = googleSaveUrl(
      googleConfig(env)!,
      { id: "11111111-1111-1111-1111-111111111111", token, attendeeName: "Ẹniọla Adébáyọ" },
      { id: "22222222-2222-2222-2222-222222222222", name: "Demo Gala", venue: "Grand Hall", startsAt: new Date("2026-12-20T18:00:00.000Z") },
    );
    const { h, b, s, payload } = decode(url);
    expect(createVerify("RSA-SHA256").update(`${h}.${b}`).verify(createPublicKey(publicPem), Buffer.from(s, "base64url"))).toBe(true);
    expect(payload).toMatchObject({ iss: "wallet@test-project.iam.gserviceaccount.com", aud: "google", typ: "savetowallet" });

    const obj = payload.payload.eventTicketObjects[0];
    const cls = payload.payload.eventTicketClasses[0];
    expect(obj.classId).toBe(cls.id);
    expect(obj.id.startsWith("3388000000012345678.")).toBe(true);
    expect(obj.barcode).toMatchObject({ type: "QR_CODE", value: `http://localhost:3100/t/${token}` });
    expect(obj.ticketHolderName).toBe("Ẹniọla Adébáyọ");
    expect(cls.dateTime.start).toBe("2026-12-20T18:00:00Z");
  });

  it("stays under Google's 1800-character limit even with long names", () => {
    const url = googleSaveUrl(
      googleConfig(env)!,
      { id: "11111111-1111-1111-1111-111111111111", token: newToken(), attendeeName: "N".repeat(200) },
      { id: "22222222-2222-2222-2222-222222222222", name: "E".repeat(200), venue: "V".repeat(200), startsAt: new Date() },
    );
    const jwt = url.replace("https://pay.google.com/gp/v/save/", "");
    expect(jwt.length).toBeLessThan(1800);
  });
});
