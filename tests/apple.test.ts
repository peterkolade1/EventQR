import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { unzipSync, strFromU8 } from "fflate";
import { beforeAll, describe, expect, it } from "vitest";
import { appleConfig, applePass } from "../lib/wallet/apple";
import { newToken } from "../lib/tokens";

// Throwaway CA + leaf: exercises our pass layout and the CMS signing, NOT Apple's trust chain.
let env: Record<string, string>;
let dir: string;
const sh = (...a: string[]) => execFileSync("openssl", a, { cwd: dir, stdio: "pipe" });

beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), "pkpass-"));
  sh("req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", "ca.key", "-out", "ca.pem", "-subj", "/CN=Test WWDR", "-days", "2");
  sh("req", "-newkey", "rsa:2048", "-nodes", "-keyout", "leaf.key", "-out", "leaf.csr", "-subj", "/CN=Pass Type ID: pass.test.tickets");
  sh("x509", "-req", "-in", "leaf.csr", "-CA", "ca.pem", "-CAkey", "ca.key", "-CAcreateserial", "-out", "leaf.pem", "-days", "2");
  const b64 = (f: string) => readFileSync(path.join(dir, f)).toString("base64");
  env = {
    APPLE_PASS_TYPE_ID: "pass.test.tickets",
    APPLE_TEAM_ID: "TEAM123456",
    APPLE_WWDR_CERT: b64("ca.pem"),
    APPLE_PASS_CERT: b64("leaf.pem"),
    APPLE_PASS_KEY: b64("leaf.key"),
  };
});

describe("apple wallet pass", () => {
  it("is not configured without env", () => {
    expect(appleConfig({})).toBeNull();
    expect(appleConfig({ ...env, APPLE_TEAM_ID: "" })).toBeNull();
  });

  it("builds a signed eventTicket whose QR is the ticket URL", async () => {
    const token = newToken();
    const buf = await applePass(
      appleConfig(env)!,
      { id: "11111111-1111-1111-1111-111111111111", token, attendeeName: "Ẹniọla Adébáyọ", status: "valid" },
      { name: "Demo Gala", venue: "Grand Hall", startsAt: new Date("2026-12-20T18:00:00Z") },
    );
    const files = unzipSync(new Uint8Array(buf));
    expect(Object.keys(files)).toEqual(expect.arrayContaining(["pass.json", "manifest.json", "signature", "icon.png", "icon@2x.png"]));

    const pass = JSON.parse(strFromU8(files["pass.json"]));
    expect(pass.passTypeIdentifier).toBe("pass.test.tickets");
    expect(pass.teamIdentifier).toBe("TEAM123456");
    expect(pass.serialNumber).toBe("11111111-1111-1111-1111-111111111111");
    expect(pass.eventTicket.primaryFields[0].value).toBe("Demo Gala");
    expect(pass.eventTicket.secondaryFields[0].value).toBe("Ẹniọla Adébáyọ");
    expect(pass.barcodes[0]).toMatchObject({ format: "PKBarcodeFormatQR", message: `http://localhost:3100/t/${token}` });
    expect(pass.voided).toBeUndefined();

    // The detached signature must verify against the manifest (chain trust skipped: test CA).
    writeFileSync(path.join(dir, "manifest.json"), files["manifest.json"]);
    writeFileSync(path.join(dir, "signature"), files["signature"]);
    const out = sh("smime", "-verify", "-inform", "DER", "-in", "signature", "-content", "manifest.json", "-noverify", "-binary", "-out", "/dev/null");
    expect(out).toBeDefined();
  });
});
