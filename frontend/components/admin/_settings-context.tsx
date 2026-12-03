"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { adminApi } from "@/lib/admin-api";
import type { AdminRuntimeSettings } from "@/lib/admin-types";

interface Ctx {
  settings: AdminRuntimeSettings | null;
  ready: boolean;
  refresh: () => Promise<void>;
}

const SettingsCtx = createContext<Ctx | null>(null);

export interface ShopInfo {
  name: string;
  displayName: string;
  logo?: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  vatPin: string;
  warranty: string;
  security: string;
}

export function getShopInfo(
  settings: AdminRuntimeSettings | null | undefined,
): ShopInfo {
  const name = (settings?.business_name || "").trim() || "RazeStore";
  return {
    name,
    displayName: name.toUpperCase(),
    logo: "/logo.jpeg",
    tagline:
      (settings?.tagline || "").trim() ||
      "Genuine Electronics · Nationwide Delivery",
    address:
      (settings?.business_address || "").trim() || "Biashara Street, Nairobi CBD",
    phone: (settings?.business_phone || "").trim() || "+254 116 103 872",
    email:
      (settings?.business_email || "").trim() || "hello@razestore.co.ke",
    website: "razestore.co.ke",
    vatPin: "P051234567X",
    warranty: "12 Months Hardware Coverage",
    security: "Warranty Void If Seal Is Damaged",
  };
}

export function formatSettingsCurrency(
  amount: string | number | null | undefined,
  currency = "KES",
  opts: { minimumFractionDigits?: number; maximumFractionDigits?: number } = {},
): string {
  const n = typeof amount === "string" ? parseFloat(amount) : Number(amount ?? 0);
  const cur = (currency || "KES").toUpperCase();
  if (!Number.isFinite(n)) return `${cur} 0`;
  return `${cur} ${n.toLocaleString("en-KE", {
    minimumFractionDigits: opts.minimumFractionDigits ?? 0,
    maximumFractionDigits: opts.maximumFractionDigits ?? 2,
  })}`;
}

export function SettingsSnapshotProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settings, setSettings] = useState<AdminRuntimeSettings | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setSettings(await adminApi.settings.runtime());
    } catch {
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <SettingsCtx.Provider value={{ settings, ready, refresh }}>
      {children}
    </SettingsCtx.Provider>
  );
}

export function useSettings(): Ctx {
  const ctx = useContext(SettingsCtx);
  if (!ctx) {
    throw new Error("useSettings must be used inside SettingsSnapshotProvider");
  }
  return ctx;
}

export function useOptionalSettings(): Ctx | null {
  return useContext(SettingsCtx);
}
