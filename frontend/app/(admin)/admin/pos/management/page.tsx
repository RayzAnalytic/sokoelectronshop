'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, Settings } from 'lucide-react';

export default function PosManagementRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/admin/settings?tab=pos');
  }, [router]);

  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 p-4 text-center">
      <Loader2 className="w-5 h-5 animate-spin text-blue-950" />
      <p className="text-[13px] text-slate-600">
        POS Management &amp; Settings has moved to Store Settings.
      </p>
      <Link
        href="/admin/settings?tab=pos"
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-blue-950 text-white text-[13px] font-medium hover:bg-blue-900"
      >
        <Settings className="w-3.5 h-3.5" />
        Open POS Settings
      </Link>
    </div>
  );
}
