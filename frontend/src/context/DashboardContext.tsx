'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  cancelBooking as apiCancelBooking,
  fetchDashboardState,
  quickBookSlot as apiQuickBookSlot,
  requestSseStreamUrl,
  saveTenantConfig as apiSaveTenantConfig,
  sendAgentReply as apiSendAgentReply,
  simulateCustomerMessage as apiSimulateCustomerMessage,
  switchVertical,
  toggleCustomerHandoff as apiToggleCustomerHandoff,
} from '@/lib/api';
import { DashboardSnapshot, VerticalConfig, VerticalId } from '@/lib/types';
import { useAuth } from './AuthContext';

interface DashboardContextValue {
  snapshot: DashboardSnapshot | null;
  loading: boolean;
  sseConnected: boolean;
  errorMsg: string | null;
  simulatorOpen: boolean;
  setSimulatorOpen: (open: boolean) => void;
  qrModalOpen: boolean;
  setQrModalOpen: (open: boolean) => void;
  urgentAlertsCount: number;
  hotLeadsCount: number;
  selectVertical: (verticalId: VerticalId) => Promise<void>;
  simulateCustomerMessage: (payload: {
    phone: string;
    name: string;
    text: string;
  }) => Promise<{ replyText: string; pausedByHandoff: boolean } | undefined>;
  sendAgentReply: (payload: {
    phone: string;
    name: string;
    text: string;
  }) => Promise<void>;
  setCustomerHandoff: (phone: string, active: boolean) => Promise<void>;
  quickBookSlot: (payload: {
    resourceId: string;
    timeSlot: string;
    customerName: string;
    customerPhone: string;
    serviceId?: string;
    pax?: number;
  }) => Promise<void>;
  cancelBooking: (bookingId: string) => Promise<void>;
  saveConfig: (config: Partial<VerticalConfig>) => Promise<void>;
  refreshSnapshot: () => Promise<void>;
}

const DashboardContext = createContext<DashboardContextValue | undefined>(undefined);

export function DashboardProvider({ children }: { children: React.ReactNode }) {
  const {
    user,
    loading: authLoading,
    activeTenantId,
    isSuperAdmin,
    selectTenant,
  } = useAuth();

  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [sseConnected, setSseConnected] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [simulatorOpen, setSimulatorOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);

  const refreshSnapshot = useCallback(async () => {
    if (!user || !activeTenantId) return;
    try {
      const initial = await fetchDashboardState(activeTenantId);
      setSnapshot(initial);
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo conectar con el servidor backend en http://localhost:4000'
      );
    } finally {
      setLoading(false);
    }
  }, [user, activeTenantId]);

  // Suscripción SSE aislada por tenantId mediante tickets de un solo uso
  useEffect(() => {
    if (authLoading) return;

    if (!user || !activeTenantId) {
      setSnapshot(null);
      setSseConnected(false);
      setLoading(false);
      return;
    }

    let cancelled = false;
    let eventSource: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    setLoading(true);
    refreshSnapshot();

    const connectIsolatedStream = async () => {
      try {
        const streamUrl = await requestSseStreamUrl(activeTenantId);
        if (cancelled) return;

        eventSource = new EventSource(streamUrl);

        eventSource.onopen = () => {
          if (!cancelled) {
            setSseConnected(true);
            setErrorMsg(null);
          }
        };

        eventSource.onmessage = (event) => {
          if (cancelled) return;
          try {
            const liveData = JSON.parse(event.data) as DashboardSnapshot;
            setSnapshot(liveData);
            setSseConnected(true);
            setErrorMsg(null);
            setLoading(false);
          } catch {
            // Ignorar tramas malformadas
          }
        };

        eventSource.onerror = () => {
          eventSource?.close();
          if (!cancelled) {
            setSseConnected(false);
            // Solicitar un nuevo ticket limpio tras 4s (los tickets son de 1 solo uso)
            retryTimer = setTimeout(connectIsolatedStream, 4000);
          }
        };
      } catch {
        if (!cancelled) {
          setSseConnected(false);
          retryTimer = setTimeout(connectIsolatedStream, 5000);
        }
      }
    };

    connectIsolatedStream();

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      eventSource?.close();
    };
  }, [authLoading, user, activeTenantId, refreshSnapshot]);

  // Atajo Ctrl + K habilitado exclusivamente para SUPER_ADMIN
  useEffect(() => {
    if (!isSuperAdmin) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSimulatorOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSuperAdmin]);

  const selectVertical = useCallback(
    async (verticalId: VerticalId) => {
      if (!isSuperAdmin) return;
      await selectTenant(verticalId);
      const raw = await switchVertical(verticalId);
      const nextSnapshot =
        raw && typeof raw === 'object' && 'snapshot' in raw
          ? (raw as unknown as { snapshot: DashboardSnapshot }).snapshot
          : raw;

      if (nextSnapshot && nextSnapshot.config) {
        setSnapshot(nextSnapshot);
      } else {
        const fresh = await fetchDashboardState(verticalId);
        setSnapshot(fresh);
      }
    },
    [isSuperAdmin, selectTenant]
  );

  const simulateCustomerMessage = useCallback(
    async (payload: { phone: string; name: string; text: string }) => {
      const res = await apiSimulateCustomerMessage(payload);
      if (res?.snapshot) setSnapshot(res.snapshot);
      return res
        ? { replyText: res.replyText, pausedByHandoff: res.pausedByHandoff }
        : undefined;
    },
    []
  );

  const sendAgentReply = useCallback(
    async (payload: { phone: string; name: string; text: string }) => {
      const res = await apiSendAgentReply(payload);
      if (res?.snapshot) setSnapshot(res.snapshot);
    },
    []
  );

  const setCustomerHandoff = useCallback(async (phone: string, active: boolean) => {
    const updated = await apiToggleCustomerHandoff(phone, active);
    if (updated) setSnapshot(updated);
  }, []);

  const quickBookSlot = useCallback(
    async (payload: {
      resourceId: string;
      timeSlot: string;
      customerName: string;
      customerPhone: string;
      serviceId?: string;
      pax?: number;
    }) => {
      const res = await apiQuickBookSlot(payload);
      if (res?.snapshot) setSnapshot(res.snapshot);
    },
    []
  );

  const cancelBooking = useCallback(async (bookingId: string) => {
    const res = await apiCancelBooking(bookingId);
    if (res?.snapshot) setSnapshot(res.snapshot);
  }, []);

  const saveConfig = useCallback(async (config: Partial<VerticalConfig>) => {
    const res = await apiSaveTenantConfig(config);
    if (res?.snapshot) setSnapshot(res.snapshot);
  }, []);

  // Contadores dinámicos para badges del Sidebar
  const { urgentAlertsCount, hotLeadsCount } = useMemo(() => {
    if (!snapshot) return { urgentAlertsCount: 0, hotLeadsCount: 0 };

    const handoffsCount = snapshot.kpis?.activeHandoffsCount ?? 0;
    const latestTempByPhone = new Map<string, string>();

    for (const msg of snapshot.messages || []) {
      if (msg.verticalId === snapshot.activeVertical && msg.leadTemperature) {
        latestTempByPhone.set(msg.customerPhone, msg.leadTemperature);
      }
    }

    let hot = 0;
    latestTempByPhone.forEach((temp) => {
      if (temp === 'CALIENTE') hot += 1;
    });

    return {
      urgentAlertsCount: handoffsCount + hot,
      hotLeadsCount: hot,
    };
  }, [snapshot]);

  return (
    <DashboardContext.Provider
      value={{
        snapshot,
        loading,
        sseConnected,
        errorMsg,
        simulatorOpen,
        setSimulatorOpen,
        qrModalOpen,
        setQrModalOpen,
        urgentAlertsCount,
        hotLeadsCount,
        selectVertical,
        simulateCustomerMessage,
        sendAgentReply,
        setCustomerHandoff,
        quickBookSlot,
        cancelBooking,
        saveConfig,
        refreshSnapshot,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard(): DashboardContextValue {
  const ctx = useContext(DashboardContext);
  if (!ctx) {
    throw new Error('useDashboard debe utilizarse dentro de un <DashboardProvider>');
  }
  return ctx;
}