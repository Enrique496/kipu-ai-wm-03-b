'use client';

import React from 'react';
import { Sidebar } from './Sidebar';
import { SimulatorDrawer } from './SimulatorDrawer';
import { useDashboard } from '@/context/DashboardContext';
import QrConnectionModal from '@/components/QrConnectionModal';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { qrModalOpen, setQrModalOpen } = useDashboard();

  return (
    <div className="min-h-screen bg-canvas text-ink-900 flex flex-col lg:flex-row">
      <Sidebar />
      <main className="flex-1 min-w-0 p-4 md:p-6 lg:p-8">
        <div className="max-w-[1440px] mx-auto">{children}</div>
      </main>
      <SimulatorDrawer />
      <QrConnectionModal open={qrModalOpen} onClose={() => setQrModalOpen(false)} />
    </div>
  );
}