export type InstallMode = "ios" | "android" | null;

/**
 * Which "add to home screen" experience applies. iPadOS reports a Mac user agent, so it is
 * recognised by touch support. Desktops and already-installed apps get null (no prompt).
 */
export function installMode(ua: string, touchPoints: number, standalone: boolean): InstallMode {
  if (standalone) return null;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  return null;
}

export const DISMISS_KEY = "validator-install-dismissed-at";
export const DISMISS_DAYS = 14;

export function recentlyDismissed(raw: string | null, now = Date.now()): boolean {
  const t = Number(raw);
  return Number.isFinite(t) && t > 0 && now - t < DISMISS_DAYS * 86_400_000;
}
