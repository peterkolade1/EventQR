"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Stats = { total: number; checkedIn: number };
type Outcome =
  | { result: "ok"; name: string }
  | { result: "already_used"; name: string; usedAt: string | null; usedByLabel: string | null }
  | { result: "void"; name: string }
  | { result: "wrong_event" }
  | { result: "invalid" }
  | { result: "error"; message: string };

const STYLE: Record<Outcome["result"], { bg: string; title: string }> = {
  ok: { bg: "bg-emerald-600", title: "Valid. Let them in" },
  already_used: { bg: "bg-amber-500", title: "Already used" },
  void: { bg: "bg-red-600", title: "Ticket cancelled" },
  wrong_event: { bg: "bg-red-600", title: "Wrong event" },
  invalid: { bg: "bg-red-600", title: "Not a valid ticket" },
  error: { bg: "bg-slate-600", title: "Couldn't check" },
};

export function Scanner({ eventId, initial }: { eventId: string; initial: Stats }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<import("qr-scanner").default | null>(null);
  const busy = useRef(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [stats, setStats] = useState(initial);
  const [camError, setCamError] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const dismissTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const resume = useCallback(() => {
    clearTimeout(dismissTimer.current);
    setOutcome(null);
    busy.current = false;
    scannerRef.current?.start().catch(() => {});
  }, []);

  const check = useCallback(async (code: string) => {
    if (busy.current) return;
    busy.current = true;
    scannerRef.current?.pause();
    let o: Outcome;
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, eventId }),
      });
      if (res.status === 401) o = { result: "error", message: "Signed out. Reload and sign in again." };
      else if (!res.ok) o = { result: "error", message: "Server error. Try again." };
      else {
        const data = await res.json();
        if (data.stats) setStats(data.stats);
        o = data;
      }
    } catch {
      o = { result: "error", message: "No connection. Ticket was NOT checked." };
    }
    setOutcome(o);
    navigator.vibrate?.(o.result === "ok" ? 80 : [120, 60, 120]);
    // Success clears itself so the queue keeps moving; anything else needs a deliberate tap.
    if (o.result === "ok") dismissTimer.current = setTimeout(resume, 1800);
  }, [resume, eventId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { default: QrScanner } = await import("qr-scanner");
      if (cancelled || !videoRef.current) return;
      const s = new QrScanner(videoRef.current, (r) => check(r.data), {
        preferredCamera: "environment",
        highlightScanRegion: true,
        maxScansPerSecond: 8,
        returnDetailedScanResult: true,
      });
      scannerRef.current = s;
      s.start().catch((e) => setCamError(e?.message ?? String(e)));
    })();
    return () => {
      cancelled = true;
      clearTimeout(dismissTimer.current);
      scannerRef.current?.destroy();
      scannerRef.current = null;
    };
  }, [check]);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  const style = outcome ? STYLE[outcome.result] : null;

  return (
    <div className="relative flex flex-1 flex-col">
      <div className="relative flex-1 bg-black">
        <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover" playsInline muted />
        {camError && (
          <p className="absolute inset-x-4 top-4 rounded-lg bg-red-600 p-3 text-sm">
            Camera unavailable: {camError}. Allow camera access in your browser settings, or type the ticket code below.
          </p>
        )}
      </div>

      <footer className="space-y-3 p-3">
        <p className="text-center text-sm text-slate-300">
          <span className="text-2xl font-semibold text-white">{stats.checkedIn}</span> / {stats.total} checked in
        </p>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (manual.trim()) check(manual).then(() => setManual(""));
          }}
        >
          <input
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            placeholder="Or paste ticket code"
            className="min-w-0 flex-1 rounded-lg bg-slate-800 px-3 py-2 text-sm placeholder:text-slate-500"
            autoCapitalize="off"
            autoCorrect="off"
          />
          <button className="rounded-lg bg-slate-700 px-4 py-2 text-sm">Check</button>
        </form>
      </footer>

      {outcome && style && (
        <button
          onClick={resume}
          className={`absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 p-6 text-center ${style.bg}`}
        >
          <p className="text-3xl font-bold">{style.title}</p>
          {"name" in outcome && <p className="text-2xl">{outcome.name}</p>}
          {outcome.result === "already_used" && (
            <p className="text-lg">
              {outcome.usedAt ? new Date(outcome.usedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}
              {outcome.usedByLabel ? ` · by ${outcome.usedByLabel}` : ""}
            </p>
          )}
          {outcome.result === "error" && <p className="text-lg">{outcome.message}</p>}
          <p className="mt-6 text-sm opacity-80">Tap to scan next</p>
        </button>
      )}
    </div>
  );
}
