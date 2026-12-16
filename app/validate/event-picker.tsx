"use client";

import { useRouter } from "next/navigation";

/** Which event this door is checking. Only shown when there is more than one. */
export function EventPicker({ events, current }: { events: { id: string; name: string }[]; current: string }) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2 px-3 pb-2 text-xs text-slate-300">
      Checking tickets for
      <select
        value={current}
        onChange={(e) => router.replace(`/validate?event=${e.target.value}`)}
        className="min-w-0 flex-1 rounded-lg bg-slate-800 px-3 py-2 text-sm font-bold text-white"
      >
        {events.map((e) => (
          <option key={e.id} value={e.id}>{e.name}</option>
        ))}
      </select>
    </label>
  );
}
