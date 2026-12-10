import { Router, Request, Response } from 'express';
import { BookingEngine } from '../engine/bookingEngine';
import { HandoffManager } from '../engine/handoffManager';
import { getWhatsAppProvider, setWhatsAppDriver } from '../adapters/whatsapp';
import {
  ChatMessage,
  ConversationSummary,
  PersistedState,
  VerticalConfig,
  VerticalId,
} from '../types';

export function createDashboardRoutes(deps: {
  getState: () => PersistedState;
  getConfig: (verticalId?: VerticalId) => VerticalConfig;
  setActiveVertical: (verticalId: VerticalId) => VerticalConfig;
  bookingEngine: BookingEngine;
  handoffManager: HandoffManager;
  appendMessage: (msg: ChatMessage) => void;
  processIncomingWhatsAppMessage: (payload: {
    phone: string;
    name: string;
    text: string;
    phoneNumberId?: string;
    wamid?: string;
    verticalId?: VerticalId;
  }) => Promise<{ replyText: string; pausedByHandoff: boolean; duplicate?: boolean }>;
  registerSseClient: (res: Response) => void;
  broadcastState: () => void;
}): Router {
  const router = Router();

  const buildSnapshot = () => {
    const state = deps.getState();
    const config = deps.getConfig(state.activeVertical);
    const date = deps.bookingEngine.getTodayDateString();
    const schedule = deps.bookingEngine.getScheduleMatrix(config, date);
    const activeBookings = state.bookings.filter(
      (b) => b.verticalId === config.id && b.status === 'CONFIRMED'
    );
    const verticalMessages = state.messages.filter((m) => m.verticalId === config.id);
    const activeHandoffs = deps.handoffManager.getActiveHandoffs(config.id);
    const handoffMap = new Map(activeHandoffs.map((h) => [h.phone, h]));

    // Agrupar conversaciones simultáneas por cliente
    const convMap = new Map<string, ConversationSummary>();
    for (const msg of verticalMessages) {
      const cleanPhone = msg.customerPhone.replace(/\D/g, '');
      const existing = convMap.get(cleanPhone);
      const handoff = handoffMap.get(cleanPhone);

      if (!existing) {
        convMap.set(cleanPhone, {
          customerPhone: cleanPhone,
          customerName: msg.customerName || `Cliente ${cleanPhone.slice(-4)}`,
          lastMessage: msg.text,
          lastSender: msg.sender,
          lastTimestamp: msg.timestamp,
          messageCount: 1,
          leadScore: msg.leadScore,
          leadTemperature: msg.leadTemperature,
          handoffActive: Boolean(handoff),
          handoffReason: handoff?.reason,
        });
      } else {
        existing.messageCount += 1;
        existing.lastMessage = msg.text;
        existing.lastSender = msg.sender;
        existing.lastTimestamp = msg.timestamp;
        if (msg.customerName && msg.sender === 'CUSTOMER') {
          existing.customerName = msg.customerName;
        }
        if (typeof msg.leadScore === 'number') {
          existing.leadScore = msg.leadScore;
          existing.leadTemperature = msg.leadTemperature;
        }
        existing.handoffActive = Boolean(handoff);
        existing.handoffReason = handoff?.reason;
      }
    }

    // Incluir handoffs activos aunque aún no tengan mensajes recientes en la ventana
    for (const h of activeHandoffs) {
      if (!convMap.has(h.phone)) {
        convMap.set(h.phone, {
          customerPhone: h.phone,
          customerName: `Cliente ${h.phone.slice(-4)}`,
          lastMessage: h.reason,
          lastSender: 'HUMAN_AGENT',
          lastTimestamp: new Date().toISOString(),
          messageCount: 0,
          handoffActive: true,
          handoffReason: h.reason,
        });
      }
    }

    const conversations = Array.from(convMap.values()).sort(
      (a, b) => new Date(b.lastTimestamp).getTime() - new Date(a.lastTimestamp).getTime()
    );

    const totalRevenue = activeBookings.reduce((sum, b) => sum + b.price, 0);
    const totalSlots = schedule.reduce((sum, s) => sum + s.totalCapacity, 0);
    const availableSlots = schedule.reduce((sum, s) => sum + s.remainingCapacity, 0);
    const occupancyRate =
      totalSlots > 0 ? Math.round(((totalSlots - availableSlots) / totalSlots) * 100) : 0;

    return {
      activeVertical: state.activeVertical,
      config,
      date,
      kpis: {
        confirmedBookings: activeBookings.length,
        estimatedRevenueSoles: totalRevenue,
        occupancyRate,
        activeHandoffsCount: activeHandoffs.length,
        activeConversationsCount: conversations.length,
        aiAutomationRate:
          verticalMessages.length > 0
            ? Math.max(70, 100 - activeHandoffs.length * 8)
            : 100,
      },
      schedule,
      bookings: activeBookings,
      messages: verticalMessages.slice(-150),
      conversations,
      handoffs: activeHandoffs,
      whatsappDriver: getWhatsAppProvider().getDriverName(),
    };
  };

  // Estado completo del Centro de Comando
  router.get('/state', (_req: Request, res: Response) => {
    return res.json(buildSnapshot());
  });

  // Stream SSE en tiempo real
  router.get('/stream', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(`data: ${JSON.stringify(buildSnapshot())}\n\n`);
    deps.registerSseClient(res);
  });

  // Cambiar de rubro en caliente (Hot-Swap Config-Driven)
  router.post('/vertical', (req: Request, res: Response) => {
    const { verticalId } = req.body as { verticalId: VerticalId };
    if (!['barberia', 'salon-belleza', 'turismo'].includes(verticalId)) {
      return res.status(400).json({ error: 'Vertical no soportada' });
    }

    deps.setActiveVertical(verticalId);
    deps.broadcastState();
    return res.json(buildSnapshot());
  });

  // Simulador interactivo de cliente WhatsApp
  router.post('/simulate-message', async (req: Request, res: Response) => {
    const { phone, name, text, verticalId } = req.body as {
      phone?: string;
      name?: string;
      text: string;
      verticalId?: VerticalId;
    };

    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'El mensaje no puede estar vacío' });
    }

    const result = await deps.processIncomingWhatsAppMessage({
      phone: phone || '51958412390',
      name: name || 'Carlos Delgado',
      text: text.trim(),
      verticalId,
    });

    return res.json({
      ...result,
      snapshot: buildSnapshot(),
    });
  });

  // Enviar mensaje como Agente Humano a un cliente específico
  router.post('/agent-reply', async (req: Request, res: Response) => {
    const { phone, name, text, verticalId } = req.body as {
      phone: string;
      name?: string;
      text: string;
      verticalId?: VerticalId;
    };

    if (!phone || !text?.trim()) {
      return res.status(400).json({ error: 'Teléfono y texto requeridos' });
    }

    const state = deps.getState();
    const targetVertical = verticalId || state.activeVertical;
    const cleanPhone = phone.replace(/\D/g, '');

    deps.handoffManager.activateHandoff(
      targetVertical,
      cleanPhone,
      'Respuesta directa de operador humano'
    );

    await getWhatsAppProvider().sendText(cleanPhone, text.trim());

    const humanMsg: ChatMessage = {
      id: `MSG-${Date.now()}`,
      verticalId: targetVertical,
      customerPhone: cleanPhone,
      customerName: name || 'Cliente WhatsApp',
      sender: 'HUMAN_AGENT',
      text: text.trim(),
      timestamp: new Date().toISOString(),
    };

    deps.appendMessage(humanMsg);
    deps.broadcastState();

    return res.json({ ok: true, snapshot: buildSnapshot() });
  });

  // Activar/Desactivar Human Handoff por cliente individual (TTL 30 min)
  router.post('/handoff/toggle', (req: Request, res: Response) => {
    const { phone, active, verticalId } = req.body as {
      phone: string;
      active: boolean;
      verticalId?: VerticalId;
    };
    if (!phone) {
      return res.status(400).json({ error: 'Número de teléfono requerido' });
    }

    const state = deps.getState();
    const targetVertical = verticalId || state.activeVertical;
    const cleanPhone = phone.replace(/\D/g, '');

    if (active) {
      deps.handoffManager.activateHandoff(
        targetVertical,
        cleanPhone,
        'Pausa manual desde Centro de Comando'
      );
    } else {
      deps.handoffManager.releaseHandoff(targetVertical, cleanPhone);
    }

    deps.broadcastState();
    return res.json(buildSnapshot());
  });

  // Crear reserva directamente haciendo clic en la grilla visual
  router.post('/schedule/quick-book', (req: Request, res: Response) => {
    const { resourceId, timeSlot, customerName, customerPhone, serviceId, pax } = req.body as {
      resourceId: string;
      timeSlot: string;
      customerName?: string;
      customerPhone?: string;
      serviceId?: string;
      pax?: number;
    };

    const state = deps.getState();
    const config = deps.getConfig(state.activeVertical);

    const outcome = deps.bookingEngine.createBooking({
      config,
      customerPhone: customerPhone || '51958412390',
      customerName: customerName || 'Reserva Manual Dashboard',
      resourceId,
      timeSlot,
      serviceId,
      pax: pax || 1,
    });

    deps.broadcastState();
    return res.json({ ...outcome, snapshot: buildSnapshot() });
  });

  router.post('/schedule/cancel', (req: Request, res: Response) => {
    const { bookingId } = req.body as { bookingId: string };
    const state = deps.getState();
    const target = state.bookings.find((b) => b.id === bookingId);

    if (!target) {
      return res.status(404).json({ error: 'Reserva no encontrada' });
    }

    target.status = 'CANCELLED';
    deps.broadcastState();
    return res.json({ cancelled: true, snapshot: buildSnapshot() });
  });

  // Estado y QR de WhatsApp (Meta Cloud API o Evolution API)
  router.get('/whatsapp/status', async (req: Request, res: Response) => {
    const driverParam = req.query.driver as 'CLOUD_API' | 'EVOLUTION' | undefined;
    if (driverParam && ['CLOUD_API', 'EVOLUTION'].includes(driverParam)) {
      setWhatsAppDriver(driverParam);
      deps.broadcastState();
    }
    const status = await getWhatsAppProvider().getStatusAndQr();
    return res.json(status);
  });

  return router;
}