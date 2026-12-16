"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Share, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type InstallNavigator = Navigator & {
  standalone?: boolean;
  install?: () => Promise<unknown>;
};

const DISMISS_KEY = "raze.installDismissed";
const emptySubscribe = () => () => {};

export default function InstallButton() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installedDuringSession, setInstalledDuringSession] = useState(false);
  const [showIOSHelp, setShowIOSHelp] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.sessionStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setInstalledDuringSession(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  if (!mounted || dismissed) return null;

  const nav = window.navigator as InstallNavigator;
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    nav.standalone === true ||
    installedDuringSession;

  if (isStandalone) return null;

  const isIOS =
    /iPad|iPhone|iPod/.test(nav.userAgent) && !("MSStream" in window);
  const canUseWebInstall = typeof nav.install === "function";

  if (!deferredPrompt && !canUseWebInstall && !isIOS) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    setShowIOSHelp(false);
    try {
      window.sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore storage errors
    }
  };

  const handleInstallClick = async () => {
    if (isIOS) {
      setShowIOSHelp((prev) => !prev);
      return;
    }

    if (typeof nav.install === "function") {
      try {
        await nav.install();
        return;
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
      }
    }

    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      if (outcome === "accepted") {
        setInstalledDuringSession(true);
      }
    }
  };

  return (
    <div className="fixed bottom-4 left-4 z-[80] print:hidden">
      {showIOSHelp && (
        <div
          role="dialog"
          aria-label="Install on iPhone or iPad"
          className="absolute bottom-full left-0 mb-2.5 w-64 rounded-lg border border-slate-200 bg-white p-3 text-[12px] text-slate-800 shadow-xl"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="leading-relaxed">
              Tap <Share className="inline w-3.5 h-3.5 text-[#202D5B] mx-0.5" />{" "}
              <strong>Share</strong> in Safari, then choose{" "}
              <strong>Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSHelp(false)}
              aria-label="Close install instructions"
              className="p-0.5 text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="inline-flex items-center rounded-full bg-[#202D5B] text-white shadow-lg ring-2 ring-white overflow-hidden">
        <button
          type="button"
          onClick={handleInstallClick}
          aria-label="Install RazeStore App"
          className="inline-flex items-center gap-2 pl-3.5 pr-2.5 h-11 text-[13px] font-semibold hover:bg-[#17213F] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>Install App</span>
        </button>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss install button"
          className="h-11 pr-3 pl-1.5 text-white/75 hover:text-white hover:bg-[#17213F] transition-colors flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
