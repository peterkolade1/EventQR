import { describe, expect, it } from "vitest";
import { installMode, recentlyDismissed } from "../lib/install";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";
const IPAD_AS_MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36";
const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36";

describe("installMode", () => {
  it("detects iPhone, iPadOS (Mac UA + touch) and Android", () => {
    expect(installMode(IPHONE, 5, false)).toBe("ios");
    expect(installMode(IPAD_AS_MAC, 5, false)).toBe("ios");
    expect(installMode(ANDROID, 5, false)).toBe("android");
  });
  it("shows nothing on desktop, a real Mac, or an installed app", () => {
    expect(installMode(DESKTOP, 0, false)).toBeNull();
    expect(installMode(IPAD_AS_MAC, 0, false)).toBeNull();
    expect(installMode(IPHONE, 5, true)).toBeNull();
    expect(installMode(ANDROID, 5, true)).toBeNull();
  });
});

describe("recentlyDismissed", () => {
  const now = Date.UTC(2026, 11, 20);
  it("suppresses for 14 days, then asks again", () => {
    expect(recentlyDismissed(String(now - 86_400_000), now)).toBe(true);
    expect(recentlyDismissed(String(now - 15 * 86_400_000), now)).toBe(false);
    expect(recentlyDismissed(null, now)).toBe(false);
    expect(recentlyDismissed("junk", now)).toBe(false);
  });
});
