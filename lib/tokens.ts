import { randomBytes } from "node:crypto";

export const newToken = () => randomBytes(16).toString("base64url");

const TOKEN_RE = /^[A-Za-z0-9_-]{22}$/;

/** Accepts a full ticket URL (.../t/<token>) or a bare token; returns the token or null. */
export function extractToken(input: string): string | null {
  const s = input.trim();
  const m = s.match(/\/t\/([A-Za-z0-9_-]{22})(?:[/?#]|$)/);
  if (m) return m[1];
  return TOKEN_RE.test(s) ? s : null;
}
