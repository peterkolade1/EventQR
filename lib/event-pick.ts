/**
 * Which event to show when nobody has chosen one: the next dated event (still counted for 12 hours
 * after it starts, so a running door doesn't switch), otherwise the newest one without a date,
 * otherwise the most recent past event.
 */
export function pickDefaultEvent<T extends { startsAt: Date | null; createdAt: Date }>(list: T[], now = new Date()): T | null {
  const cutoff = now.getTime() - 12 * 3600_000;
  const dated = list.filter((e) => e.startsAt);
  const upcoming = dated.filter((e) => e.startsAt!.getTime() >= cutoff).sort((a, b) => a.startsAt!.getTime() - b.startsAt!.getTime());
  if (upcoming[0]) return upcoming[0];
  const undated = list.filter((e) => !e.startsAt).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  if (undated[0]) return undated[0];
  return [...dated].sort((a, b) => b.startsAt!.getTime() - a.startsAt!.getTime())[0] ?? null;
}
