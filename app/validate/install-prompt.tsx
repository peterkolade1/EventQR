"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { DISMISS_KEY, installMode, recentlyDismissed, type InstallMode } from "@/lib/install";

// Chrome/Edge/Samsung fire this before offering install; it isn't in the DOM lib types.
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

export function InstallPrompt() {
  const [mode, setMode] = useState<InstallMode>(null);
  const [deferred, setDeferred] = useState<InstallEvent | null>(null);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const m = installMode(navigator.userAgent, navigator.maxTouchPoints, standalone);
    if (!m || recentlyDismissed(localStorage.getItem(DISMISS_KEY))) return;

    const onPrompt = (e: Event) => {
      e.preventDefault(); // keep the event so our own button can trigger the native dialog
      setDeferred(e as InstallEvent);
      setMode("android");
    };
    const onInstalled = () => setMode(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    // iOS never fires beforeinstallprompt, so show the manual steps straight away.
    // Android waits for the event, so we never offer an install the browser can't do.
    const iosTimer = m === "ios" ? setTimeout(() => setMode("ios"), 0) : undefined;
    return () => {
      clearTimeout(iosTimer);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!mode) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setMode(null);
  };
  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    if (outcome === "dismissed") localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setDeferred(null);
    setMode(null);
  };

  return (
    <div role="region" aria-label="Install app" className="mx-3 mb-2 flex items-start gap-3 rounded-xl bg-slate-800 p-3 text-sm">
      <Image src="/icon-192.png" alt="" width={40} height={40} className="rounded-lg ring-1 ring-slate-600" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">Add the scanner to your home screen</p>
        {mode === "android" ? (
          <p className="mt-0.5 text-slate-300">Opens full screen and starts faster at the door.</p>
        ) : (
          <p className="mt-0.5 text-slate-300">
            Tap the <b>Share</b> button (the square with an arrow, at the bottom of Safari), then choose <b>Add to Home Screen</b>.
          </p>
        )}
        {mode === "android" && (
          <button onClick={install} className="mt-2 rounded-lg bg-white px-3 py-1.5 font-medium text-slate-900">
            Add to home screen
          </button>
        )}
      </div>
      <button onClick={dismiss} aria-label="Dismiss" className="px-1 text-xl leading-none text-slate-400">
        ×
      </button>
    </div>
  );
}
