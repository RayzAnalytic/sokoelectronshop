'use client';

import React, { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import AdminSidebar, { PAGE_KEY_BY_HREF } from "@/components/admin/AdminSidebar";
import AdminHeader from "@/components/admin/AdminHeader";
import { AdminShellProvider } from "@/components/admin/AdminShellContext";
import { SettingsSnapshotProvider } from "@/components/admin/_settings-context";
import AIAutomationCopilot from "@/components/admin/aiautomation";
import { adminApi } from "@/lib/admin-api";

const SORTED_ROUTES = Object.entries(PAGE_KEY_BY_HREF).sort(
  (a, b) => b[0].length - a[0].length,
);

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [aiOpen, setAiOpen] = useState(false);
  const handleOpenChange = useCallback((next: boolean) => setAiOpen(next), []);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!pathname) return;
    const ac = new AbortController();
    adminApi.users
      .myPermissions(ac.signal)
      .then((res) => {
        if (ac.signal.aborted) return;
        if (res.is_administrator || res.role === "Administrator") return;
        const allowed = res.permissions ?? res.pages ?? [];
        if (!Array.isArray(allowed) || allowed.length === 0) return;

        const match = SORTED_ROUTES.find(([href]) =>
          href === "/admin"
            ? pathname === "/admin"
            : pathname === href || pathname.startsWith(href + "/"),
        );
        if (match && !allowed.includes(match[1])) {
          router.replace(res.dashboard_url || "/admin");
        }
      })
      .catch(() => {
      });
    return () => ac.abort();
  }, [pathname, router]);

  return (
    <SettingsSnapshotProvider>
      <AdminShellProvider>
        <div className="admin-no-scrollbar h-screen overflow-hidden flex bg-white text-slate-900">
          <AdminSidebar />

          <div className="flex-1 flex flex-col min-w-0">
            <AdminHeader />

            <main className="flex-1 min-h-0 overflow-y-auto bg-slate-50">
              <div className="max-w-[1700px] mx-auto px-1 sm:px-1 lg:px-1 py-1">
                {children}
              </div>
            </main>
          </div>

          <div
            aria-hidden="true"
            onClick={() => setAiOpen(false)}
            className={`fixed inset-0 z-[125] bg-slate-900/30 backdrop-blur-sm transition-opacity duration-150 ${aiOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
          />

          <AIAutomationCopilot
            open={aiOpen}
            onOpenChange={handleOpenChange}
          />
        </div>
      </AdminShellProvider>
    </SettingsSnapshotProvider>
  );
}
