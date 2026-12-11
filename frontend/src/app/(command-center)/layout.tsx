'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { DashboardProvider } from '@/context/DashboardContext';
import { AppShell } from '@/components/shell';

const SUPER_ADMIN_ONLY_PATHS = ['/swarm', '/finops', '/ui-gallery'];

function RouteRoleGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { loading, isSuperAdmin } = useAuth();

  useEffect(() => {
    if (loading) return;
    const isRestricted = SUPER_ADMIN_ONLY_PATHS.some((prefix) =>
      pathname.startsWith(prefix)
    );
    if (isRestricted && !isSuperAdmin) {
      router.replace('/');
    }
  }, [loading, isSuperAdmin, pathname, router]);

  return <>{children}</>;
}

export default function CommandCenterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardProvider>
      <RouteRoleGuard>
        <AppShell>{children}</AppShell>
      </RouteRoleGuard>
    </DashboardProvider>
  );
}