"use client";

import { useRef, useState, useSyncExternalStore, useTransition } from "react";
import { markWhatsappShared } from "./actions";

const noop = () => () => {};
/** True on phones whose browser can hand a file to the share sheet (iPhone Safari, Android Chrome). */
function useCanShareFiles() {
  return useSyncExternalStore(
    noop,
    () => {
      try {
        const probe = new File(["x"], "t.pdf", { type: "application/pdf" });
        return typeof navigator.share === "function" && !!navigator.canShare?.({ files: [probe] });
      } catch {
        return false;
      }
    },
    () => false,
  );
}

type Phase = "idle" | "loading" | "ready" | "error";

/**
 * Opens the phone's share sheet with the ticket PDF attached, so the admin picks WhatsApp and the guest.
 * Browsers only allow sharing right after a tap; if the PDF took too long to fetch, the button turns into
 * "Tap to send" with the file already downloaded, and the second tap shares it.
 */
export function SharePdfButton({ id, token, name, eventName, shared }: { id: string; token: string; name: string; eventName: string; shared: boolean }) {
  const canShare = useCanShareFiles();
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const file = useRef<File | null>(null);
  const [, start] = useTransition();
  if (!canShare) return null;

  const share = async (f: File) => {
    try {
      await navigator.share({ files: [f], title: `Ticket for ${eventName}`, text: `Hi ${name.split(" ")[0]}, here is your ticket for ${eventName}. Show the QR code at the door. It works once, so please don't share it.` });
      start(() => markWhatsappShared(id));
      setPhase("idle");
    } catch (e) {
      const err = e as DOMException;
      if (err?.name === "AbortError") setPhase("idle"); // they closed the sheet
      else if (err?.name === "NotAllowedError") setPhase("ready"); // too long since the tap: ask for another
      else {
        setError("Couldn't open the share sheet");
        setPhase("error");
      }
    }
  };

  const onClick = async () => {
    setError(null);
    if (file.current) return share(file.current);
    setPhase("loading");
    try {
      const res = await fetch(`/t/${token}/pdf`);
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      file.current = new File([blob], `ticket-${name.replace(/[^\w]+/g, "-").replace(/^-|-$/g, "") || "guest"}.pdf`, { type: "application/pdf" });
    } catch {
      setError("Couldn't load the ticket PDF");
      setPhase("error");
      return;
    }
    await share(file.current);
  };

  return (
    <span className="flex flex-col items-start gap-1">
      <button
        onClick={onClick}
        disabled={phase === "loading"}
        className={`rounded-md px-2 py-1 text-xs font-medium disabled:opacity-60 ${shared && phase === "idle" ? "bg-slate-100 text-slate-600" : "bg-emerald-600 text-white"}`}
      >
        {phase === "loading" ? "Preparing…" : phase === "ready" ? "Tap to send" : shared ? "PDF ✓" : "Send PDF"}
      </button>
      {error && <span role="alert" className="text-xs text-red-700">{error}</span>}
    </span>
  );
}
