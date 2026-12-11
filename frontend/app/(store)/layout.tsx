import React from 'react';
import Navbar from '@/components/homepage/Navbar';
import Footer from '@/components/homepage/Footer';
import SupportWidget from '@/components/homepage/SupportWidget';

export default function StorePagesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#F4F6FA] text-slate-900 flex flex-col font-sans">
      <Navbar />
      <main className="flex-1 w-full">{children}</main>
      <Footer />
      <SupportWidget shopName="RAZE STORE" />
    </div>
  );
}
