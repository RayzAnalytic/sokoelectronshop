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

const emptySubscribe = () => () => {};

type InstallButtonProps = {
  variant?: "navbar" | "menu";
};

export default function InstallButton({ variant = "navbar" }: InstallButtonProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installedDuringSession, setInstalledDuringSession] = useState(false);
  const [showIOSHelp, setShowIOSHelp] = useState(false);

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

  if (!mounted) return null;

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
    <div className={variant === "menu" ? "px-3 pt-1" : "relative inline-flex items-center"}>
      <button
        type="button"
        onClick={handleInstallClick}
        aria-label="Install RazeStore App"
        className={
          variant === "menu"
            ? "w-full flex items-center justify-center gap-2 px-3 min-h-[44px] rounded-lg bg-[#202D5B] text-white text-[13.5px] font-semibold hover:bg-[#17213F] transition-colors"
            : "inline-flex items-center gap-1.5 min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-full bg-[#202D5B] text-white text-[12px] font-semibold hover:bg-[#17213F] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#202D5B]"
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{variant === "menu" ? "Install RazeStore App" : "Install"}</span>
      </button>

      {showIOSHelp && (
        <div
          role="dialog"
          aria-label="Install on iPhone or iPad"
          className={
            variant === "menu"
              ? "mt-2 rounded-lg border border-slate-200 bg-[#F4F6FA] p-3 text-[12px] text-slate-800"
              : "absolute right-0 top-full mt-2 w-64 rounded-lg border border-slate-200 bg-white p-3 text-[12px] text-slate-800 shadow-xl z-[80]"
          }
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
    </div>
  );
}
