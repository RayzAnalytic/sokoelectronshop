'use client';

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import AdminSidebar, { PAGE_KEY_BY_HREF } from "@/components/admin/AdminSidebar";
import AdminHeader from "@/components/admin/AdminHeader";
import { AdminShellProvider, useAdminShell } from "@/components/admin/AdminShellContext";
import { SettingsSnapshotProvider } from "@/components/admin/_settings-context";
import AIAutomationCopilot from "@/components/admin/aiautomation";

const SORTED_ROUTES = Object.entries(PAGE_KEY_BY_HREF).sort(
  (a, b) => b[0].length - a[0].length,
);

function AdminLayoutInner({ children }: { children: React.ReactNode }) {
  const [aiOpen, setAiOpen] = useState(false);
  const handleOpenChange = useCallback((next: boolean) => setAiOpen(next), []);
  const pathname = usePathname();
  const router = useRouter();
  const { permLoaded, isAdministrator, allowedPages, dashboardUrl } = useAdminShell();

  const currentPageKey = useMemo(() => {
    if (!pathname) return null;
    const match = SORTED_ROUTES.find(([href]) =>
      href === "/admin"
        ? pathname === "/admin"
        : pathname === href || pathname.startsWith(href + "/"),
    );
    return match ? match[1] : null;
  }, [pathname]);

  const isAuthorized = useMemo(() => {
    if (!permLoaded) return false;
    if (isAdministrator) return true;
    if (!currentPageKey) return allowedPages.length > 0;
    return allowedPages.includes(currentPageKey);
  }, [permLoaded, isAdministrator, currentPageKey, allowedPages]);

  useEffect(() => {
    if (!permLoaded || isAdministrator) return;
    if (!isAuthorized) {
      const fallback = dashboardUrl && dashboardUrl !== pathname ? dashboardUrl : "/auth/login";
      router.replace(fallback);
    }
  }, [permLoaded, isAdministrator, isAuthorized, dashboardUrl, pathname, router]);

  return (
    <div className="admin-no-scrollbar h-screen overflow-hidden flex bg-white text-slate-900">
      <AdminSidebar />

      <div className="flex-1 flex flex-col min-w-0">
        <AdminHeader />

        <main className="flex-1 min-h-0 overflow-y-auto bg-slate-50">
          <div className="max-w-[1700px] mx-auto px-1 sm:px-1 lg:px-1 py-1">
            {!permLoaded || !isAuthorized ? (
              <div className="min-h-[60vh] flex items-center justify-center gap-2 text-[13px] text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-blue-950" />
                Checking access…
              </div>
            ) : (
              children
            )}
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
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SettingsSnapshotProvider>
      <AdminShellProvider>
        <AdminLayoutInner>{children}</AdminLayoutInner>
      </AdminShellProvider>
    </SettingsSnapshotProvider>
  );
}
