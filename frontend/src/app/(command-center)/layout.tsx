import React from 'react';
import { DashboardProvider } from '@/context/DashboardContext';
import { AppShell } from '@/components/shell';

export default function CommandCenterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardProvider>
      <AppShell>{children}</AppShell>
    </DashboardProvider>
  );
}