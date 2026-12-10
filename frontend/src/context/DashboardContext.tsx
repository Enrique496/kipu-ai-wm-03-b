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
  cancelBookingById,
  createQuickSlotBooking,
  fetchInitialState,
  sendHumanAgentReply,
  sendSimulatedWhatsAppMessage,
  subscribeToDashboardStream,
  switchVertical,
  toggleHumanHandoff,
} from '@/lib/api';
import { DashboardSnapshot, VerticalId } from '@/lib/types';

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
  refreshSnapshot: () => Promise<void>;
}

const DashboardContext = createContext<DashboardContextValue | undefined>(undefined);

export function DashboardProvider({ children }: { children: React.ReactNode }) {
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [sseConnected, setSseConnected] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [simulatorOpen, setSimulatorOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);

  const refreshSnapshot = useCallback(async () => {
    try {
      const initial = await fetchInitialState();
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
  }, []);

  useEffect(() => {
    refreshSnapshot();

    const unsubscribe = subscribeToDashboardStream(
      (liveData) => {
        setSnapshot(liveData);
        setSseConnected(true);
        setErrorMsg(null);
        setLoading(false);
      },
      () => {
        setSseConnected(false);
      }
    );

    return () => unsubscribe();
  }, [refreshSnapshot]);

  // Atajo global Ctrl + K para abrir/cerrar el Simulador WhatsApp desde cualquier ruta
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSimulatorOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const selectVertical = useCallback(async (verticalId: VerticalId) => {
    const raw = await switchVertical(verticalId);
    const nextSnapshot =
      raw && typeof raw === 'object' && 'snapshot' in raw
        ? (raw as unknown as { snapshot: DashboardSnapshot }).snapshot
        : raw;

    if (nextSnapshot && nextSnapshot.config) {
      setSnapshot(nextSnapshot);
    } else {
      const fresh = await fetchInitialState();
      setSnapshot(fresh);
    }
  }, []);

  const simulateCustomerMessage = useCallback(
    async (payload: { phone: string; name: string; text: string }) => {
      const res = await sendSimulatedWhatsAppMessage(payload);
      if (res?.snapshot) setSnapshot(res.snapshot);
      return res
        ? { replyText: res.replyText, pausedByHandoff: res.pausedByHandoff }
        : undefined;
    },
    []
  );

  const sendAgentReply = useCallback(
    async (payload: { phone: string; name: string; text: string }) => {
      const res = await sendHumanAgentReply(payload);
      if (res?.snapshot) setSnapshot(res.snapshot);
    },
    []
  );

  const setCustomerHandoff = useCallback(async (phone: string, active: boolean) => {
    const updated = await toggleHumanHandoff(phone, active);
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
      const res = await createQuickSlotBooking(payload);
      if (res?.snapshot) setSnapshot(res.snapshot);
    },
    []
  );

  const cancelBooking = useCallback(async (bookingId: string) => {
    const res = await cancelBookingById(bookingId);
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