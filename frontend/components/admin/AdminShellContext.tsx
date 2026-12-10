"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { adminApi } from "@/lib/admin-api";

type Ctx = {
  collapsed: boolean;
  toggle: () => void;
  setCollapsed: (v: boolean) => void;
  mobileOpen: boolean;
  setMobileOpen: React.Dispatch<React.SetStateAction<boolean>>;
  permLoaded: boolean;
  isAdministrator: boolean;
  allowedPages: string[];
  dashboardUrl: string;
  hasPage: (key: string) => boolean;
  refreshPermissions: () => void;
};

const STORAGE_KEY = "admin.sidebar.collapsed";

const AdminShellContext = createContext<Ctx>({
  collapsed: false,
  toggle: () => {},
  setCollapsed: () => {},
  mobileOpen: false,
  setMobileOpen: () => {},
  permLoaded: false,
  isAdministrator: false,
  allowedPages: [],
  dashboardUrl: "/admin",
  hasPage: () => false,
  refreshPermissions: () => {},
});

export function AdminShellProvider({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsedState] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [permLoaded, setPermLoaded] = useState(false);
  const [isAdministrator, setIsAdministrator] = useState(false);
  const [allowedPages, setAllowedPages] = useState<string[]>([]);
  const [dashboardUrl, setDashboardUrl] = useState("/admin");
  const [permTick, setPermTick] = useState(0);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "1") setCollapsedState(true);
    } catch {
    }
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    adminApi.users
      .myPermissions(ac.signal)
      .then((res) => {
        if (ac.signal.aborted) return;
        const isAdmin = Boolean(
          res.is_administrator || res.role === "Administrator",
        );
        const pages = Array.isArray(res.permissions ?? res.pages)
          ? (res.permissions ?? res.pages ?? [])
          : [];
        setIsAdministrator(isAdmin);
        setAllowedPages(pages);
        setDashboardUrl(res.dashboard_url || "/admin");
        setPermLoaded(true);
      })
      .catch(() => {
        if (!ac.signal.aborted) {
          setIsAdministrator(false);
          setAllowedPages([]);
          setPermLoaded(true);
        }
      });
    return () => ac.abort();
  }, [permTick]);

  const setCollapsed = useCallback((v: boolean) => {
    setCollapsedState(v);
    try {
      window.localStorage.setItem(STORAGE_KEY, v ? "1" : "0");
    } catch {
    }
  }, []);

  const toggle = useCallback(() => {
    setCollapsedState((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
      }
      return next;
    });
  }, []);

  const refreshPermissions = useCallback(() => {
    setPermTick((t) => t + 1);
  }, []);

  const hasPage = useCallback(
    (key: string) => {
      if (!permLoaded) return false;
      if (isAdministrator) return true;
      return allowedPages.includes(key);
    },
    [permLoaded, isAdministrator, allowedPages],
  );

  const value = useMemo<Ctx>(
    () => ({
      collapsed,
      toggle,
      setCollapsed,
      mobileOpen,
      setMobileOpen,
      permLoaded,
      isAdministrator,
      allowedPages,
      dashboardUrl,
      hasPage,
      refreshPermissions,
    }),
    [
      collapsed,
      toggle,
      setCollapsed,
      mobileOpen,
      setMobileOpen,
      permLoaded,
      isAdministrator,
      allowedPages,
      dashboardUrl,
      hasPage,
      refreshPermissions,
    ],
  );

  return (
    <AdminShellContext.Provider value={value}>
      {children}
    </AdminShellContext.Provider>
  );
}

export const useAdminShell = () => useContext(AdminShellContext);
