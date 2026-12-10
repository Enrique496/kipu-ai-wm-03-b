import { DashboardSnapshot, VerticalId, WhatsAppConnectionStatus } from './types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export async function fetchInitialState(): Promise<DashboardSnapshot> {
  const res = await fetch(`${API_BASE}/api/dashboard/state`, { cache: 'no-store' });
  if (!res.ok) throw new Error('No se pudo conectar al backend de KIPU AI');
  return res.json();
}

export function subscribeToDashboardStream(
  onUpdate: (snapshot: DashboardSnapshot) => void,
  onError?: () => void
): () => void {
  const eventSource = new EventSource(`${API_BASE}/api/dashboard/stream`);

  eventSource.onmessage = (event) => {
    try {
      const parsed = JSON.parse(event.data) as DashboardSnapshot;
      onUpdate(parsed);
    } catch {
      // Ignorar paquetes malformados
    }
  };

  eventSource.onerror = () => {
    onError?.();
  };

  return () => {
    eventSource.close();
  };
}

export async function switchVertical(verticalId: VerticalId): Promise<DashboardSnapshot> {
  const res = await fetch(`${API_BASE}/api/dashboard/vertical`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ verticalId }),
  });
  return res.json();
}

export async function sendSimulatedWhatsAppMessage(payload: {
  phone: string;
  name: string;
  text: string;
}): Promise<{ replyText: string; pausedByHandoff: boolean; snapshot: DashboardSnapshot }> {
  const res = await fetch(`${API_BASE}/api/dashboard/simulate-message`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function sendHumanAgentReply(payload: {
  phone: string;
  name: string;
  text: string;
}): Promise<{ ok: boolean; snapshot: DashboardSnapshot }> {
  const res = await fetch(`${API_BASE}/api/dashboard/agent-reply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function toggleHumanHandoff(
  phone: string,
  active: boolean
): Promise<DashboardSnapshot> {
  const res = await fetch(`${API_BASE}/api/dashboard/handoff/toggle`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, active }),
  });
  return res.json();
}

export async function createQuickSlotBooking(payload: {
  resourceId: string;
  timeSlot: string;
  customerName: string;
  customerPhone: string;
  serviceId?: string;
  pax?: number;
}): Promise<{ success: boolean; message: string; snapshot: DashboardSnapshot }> {
  const res = await fetch(`${API_BASE}/api/dashboard/schedule/quick-book`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function cancelBookingById(
  bookingId: string
): Promise<{ cancelled: boolean; snapshot: DashboardSnapshot }> {
  const res = await fetch(`${API_BASE}/api/dashboard/schedule/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bookingId }),
  });
  return res.json();
}

export async function fetchWhatsAppConnectionStatus(
  driver?: 'CLOUD_API' | 'EVOLUTION'
): Promise<WhatsAppConnectionStatus> {
  const query = driver ? `?driver=${driver}` : '';
  const res = await fetch(`${API_BASE}/api/dashboard/whatsapp/status${query}`, {
    cache: 'no-store',
  });
  return res.json();
}