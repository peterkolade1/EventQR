import { describe, expect, it } from "vitest";
import { pickDefaultEvent } from "../lib/event-pick";

const now = new Date("2026-12-15T20:00:00Z");
const ev = (id: string, startsAt: string | null, createdAt = "2026-12-01T00:00:00Z") => ({
  id,
  startsAt: startsAt ? new Date(startsAt) : null,
  createdAt: new Date(createdAt),
});
const pick = (list: ReturnType<typeof ev>[]) => pickDefaultEvent(list, now)?.id ?? null;

describe("pickDefaultEvent", () => {
  it("returns null with no events", () => expect(pick([])).toBeNull());

  it("keeps tonight's event while it runs, even after a newer one is created", () => {
    expect(pick([ev("next-month", "2027-01-20T18:00:00Z", "2026-12-15T19:00:00Z"), ev("tonight", "2026-12-15T18:00:00Z")])).toBe("tonight");
  });

  it("moves to the next event once the last one is over", () => {
    expect(pick([ev("yesterday", "2026-12-14T18:00:00Z"), ev("next", "2027-01-20T18:00:00Z")])).toBe("next");
  });

  it("falls back to the newest undated event, then the latest past one", () => {
    expect(pick([ev("old", "2026-01-01T00:00:00Z"), ev("a", null, "2026-12-01T00:00:00Z"), ev("b", null, "2026-12-02T00:00:00Z")])).toBe("b");
    expect(pick([ev("older", "2026-01-01T00:00:00Z"), ev("recent", "2026-11-01T00:00:00Z")])).toBe("recent");
  });
});
