import { Router, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { BookingEngine } from '../engine/bookingEngine';
import { HandoffManager } from '../engine/handoffManager';
import { getWhatsAppProvider, setWhatsAppDriver } from '../adapters/whatsapp';
import { getSupabaseAdmin } from '../db/supabaseAdmin';
import { requireAuth, requireRole } from '../middleware/requireAuth';
import { consumeSseTicket } from '../middleware/sseTickets';
import {
  broadcastToTenant,
  registerTenantSseClient,
} from '../middleware/tenantSseBus';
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

  const buildSnapshotForTenant = (tenantId: VerticalId) => {
    const state = deps.getState();
    const config = deps.getConfig(tenantId);
    const date = deps.bookingEngine.getTodayDateString();
    const schedule = deps.bookingEngine.getScheduleMatrix(config, date);

    const activeBookings = state.bookings.filter(
      (b) => b.verticalId === tenantId && b.status === 'CONFIRMED'
    );
    const verticalMessages = state.messages.filter(
      (m) => m.verticalId === tenantId
    );
    const activeHandoffs = deps.handoffManager.getActiveHandoffs(tenantId);
    const handoffMap = new Map(activeHandoffs.map((h) => [h.phone, h]));

    // Agrupar conversaciones simultáneas por cliente dentro de este tenant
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
      (a, b) =>
        new Date(b.lastTimestamp).getTime() - new Date(a.lastTimestamp).getTime()
    );

    const totalRevenue = activeBookings.reduce((sum, b) => sum + b.price, 0);
    const totalSlots = schedule.reduce((sum, s) => sum + s.totalCapacity, 0);
    const availableSlots = schedule.reduce(
      (sum, s) => sum + s.remainingCapacity,
      0
    );
    const occupancyRate =
      totalSlots > 0
        ? Math.round(((totalSlots - availableSlots) / totalSlots) * 100)
        : 0;

    return {
      activeVertical: tenantId,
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

  // Difunde cambios únicamente a los navegadores conectados a ese tenantId
  const notifyTenantUpdate = (tenantId: VerticalId) => {
    broadcastToTenant(tenantId, buildSnapshotForTenant(tenantId));
    deps.broadcastState();
  };

  // GET /api/dashboard/state — Estado aislado de la empresa del usuario autenticado
  router.get('/state', requireAuth, (req: Request, res: Response) => {
    const tenantId = req.auth!.effectiveTenantId as VerticalId;
    return res.json(buildSnapshotForTenant(tenantId));
  });

  // GET /api/dashboard/stream?ticket=... — Stream SSE particionado por empresa
  router.get('/stream', (req: Request, res: Response) => {
    const ticket = typeof req.query.ticket === 'string' ? req.query.ticket : '';
    const auth = consumeSseTicket(ticket);

    if (!auth) {
      return res.status(401).json({
        error: 'INVALID_SSE_TICKET',
        message: 'Ticket SSE inválido o expirado. Solicita uno nuevo en /api/auth/sse-ticket.',
      });
    }

    const tenantId = auth.effectiveTenantId as VerticalId;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(`data: ${JSON.stringify(buildSnapshotForTenant(tenantId))}\n\n`);
    registerTenantSseClient(tenantId, res);
  });

  // POST /api/dashboard/vertical — Solo SUPER_ADMIN puede conmutar empresas demo
  router.post(
    '/vertical',
    requireAuth,
    requireRole('SUPER_ADMIN'),
    (req: Request, res: Response) => {
      const { verticalId } = req.body as { verticalId: VerticalId };
      if (!['barberia', 'salon-belleza', 'turismo'].includes(verticalId)) {
        return res.status(400).json({ error: 'Vertical no soportada' });
      }

      deps.setActiveVertical(verticalId);
      notifyTenantUpdate(verticalId);
      return res.json(buildSnapshotForTenant(verticalId));
    }
  );

  // POST /api/dashboard/simulate-message — Simulador exclusivo para demos internas (SUPER_ADMIN)
  router.post(
    '/simulate-message',
    requireAuth,
    requireRole('SUPER_ADMIN'),
    async (req: Request, res: Response) => {
      const { phone, name, text } = req.body as {
        phone?: string;
        name?: string;
        text: string;
      };

      if (!text || !text.trim()) {
        return res.status(400).json({ error: 'El mensaje no puede estar vacío' });
      }

      const tenantId = req.auth!.effectiveTenantId as VerticalId;

      const result = await deps.processIncomingWhatsAppMessage({
        phone: phone || '51958412390',
        name: name || 'Carlos Delgado',
        text: text.trim(),
        verticalId: tenantId,
      });

      notifyTenantUpdate(tenantId);

      return res.json({
        ...result,
        snapshot: buildSnapshotForTenant(tenantId),
      });
    }
  );

  // POST /api/dashboard/agent-reply — Respuesta manual del operador aislada a su empresa
  router.post('/agent-reply', requireAuth, async (req: Request, res: Response) => {
    const { phone, name, text } = req.body as {
      phone: string;
      name?: string;
      text: string;
    };

    if (!phone || !text?.trim()) {
      return res.status(400).json({ error: 'Teléfono y texto requeridos' });
    }

    const tenantId = req.auth!.effectiveTenantId as VerticalId;
    const cleanPhone = phone.replace(/\D/g, '');

    deps.handoffManager.activateHandoff(
      tenantId,
      cleanPhone,
      'Respuesta directa de operador humano'
    );

    await getWhatsAppProvider().sendText(cleanPhone, text.trim());

    const humanMsg: ChatMessage = {
      id: `MSG-${Date.now()}`,
      verticalId: tenantId,
      customerPhone: cleanPhone,
      customerName: name || 'Cliente WhatsApp',
      sender: 'HUMAN_AGENT',
      text: text.trim(),
      timestamp: new Date().toISOString(),
    };

    deps.appendMessage(humanMsg);
    notifyTenantUpdate(tenantId);

    return res.json({ ok: true, snapshot: buildSnapshotForTenant(tenantId) });
  });

  // POST /api/dashboard/handoff/toggle — Pausa/Reactiva IA solo dentro de la empresa del usuario
  router.post('/handoff/toggle', requireAuth, (req: Request, res: Response) => {
    const { phone, active } = req.body as {
      phone: string;
      active: boolean;
    };

    if (!phone) {
      return res.status(400).json({ error: 'Número de teléfono requerido' });
    }

    const tenantId = req.auth!.effectiveTenantId as VerticalId;
    const cleanPhone = phone.replace(/\D/g, '');

    if (active) {
      deps.handoffManager.activateHandoff(
        tenantId,
        cleanPhone,
        'Pausa manual desde Centro de Comando'
      );
    } else {
      deps.handoffManager.releaseHandoff(tenantId, cleanPhone);
    }

    notifyTenantUpdate(tenantId);
    return res.json(buildSnapshotForTenant(tenantId));
  });

  // POST /api/dashboard/schedule/quick-book — Reserva directa en grilla del tenant autenticado
  router.post(
    '/schedule/quick-book',
    requireAuth,
    (req: Request, res: Response) => {
      const { resourceId, timeSlot, customerName, customerPhone, serviceId, pax } =
        req.body as {
          resourceId: string;
          timeSlot: string;
          customerName?: string;
          customerPhone?: string;
          serviceId?: string;
          pax?: number;
        };

      const tenantId = req.auth!.effectiveTenantId as VerticalId;
      const config = deps.getConfig(tenantId);

      const outcome = deps.bookingEngine.createBooking({
        config,
        customerPhone: customerPhone || '51958412390',
        customerName: customerName || 'Reserva Manual Dashboard',
        resourceId,
        timeSlot,
        serviceId,
        pax: pax || 1,
      });

      notifyTenantUpdate(tenantId);
      return res.json({ ...outcome, snapshot: buildSnapshotForTenant(tenantId) });
    }
  );

  // POST /api/dashboard/schedule/cancel — Cancela únicamente reservas pertenecientes al tenant
  router.post('/schedule/cancel', requireAuth, (req: Request, res: Response) => {
    const { bookingId } = req.body as { bookingId: string };
    const tenantId = req.auth!.effectiveTenantId as VerticalId;
    const state = deps.getState();

    const target = state.bookings.find(
      (b) => b.id === bookingId && b.verticalId === tenantId
    );

    if (!target) {
      return res.status(404).json({
        error: 'BOOKING_NOT_FOUND',
        message: 'Reserva no encontrada dentro de tu empresa.',
      });
    }

    target.status = 'CANCELLED';
    notifyTenantUpdate(tenantId);
    return res.json({ cancelled: true, snapshot: buildSnapshotForTenant(tenantId) });
  });

  // PUT /api/dashboard/config — Guarda catálogo, precios y horarios del cliente en Supabase y disco
  router.put(
    '/config',
    requireAuth,
    requireRole('SUPER_ADMIN', 'CLIENT_ADMIN'),
    async (req: Request, res: Response) => {
      try {
        const tenantId = req.auth!.effectiveTenantId as VerticalId;
        const currentConfig = deps.getConfig(tenantId);
        const incoming = req.body as Partial<VerticalConfig>;

        const updatedConfig: VerticalConfig = {
          ...currentConfig,
          businessName: incoming.businessName?.trim() || currentConfig.businessName,
          openHour: incoming.openHour || currentConfig.openHour,
          closeHour: incoming.closeHour || currentConfig.closeHour,
          slotIntervalMinutes:
            Number(incoming.slotIntervalMinutes) ||
            currentConfig.slotIntervalMinutes,
          greeting: incoming.greeting?.trim() || currentConfig.greeting,
          services: Array.isArray(incoming.services)
            ? incoming.services
            : currentConfig.services,
          resources: Array.isArray(incoming.resources)
            ? incoming.resources
            : currentConfig.resources,
        };

        // 1. Persistir en Supabase (tabla tenants)
        const supabase = getSupabaseAdmin();
        await supabase
          .from('tenants')
          .update({
            business_name: updatedConfig.businessName,
            config: updatedConfig,
            updated_at: new Date().toISOString(),
          })
          .eq('id', tenantId);

        // 2. Sincronizar archivo JSON local si existe para reflejo inmediato en memoria
        const localConfigPath = path.resolve(
          __dirname,
          '../../configs',
          `${tenantId}.json`
        );
        if (fs.existsSync(localConfigPath)) {
          fs.writeFileSync(
            localConfigPath,
            JSON.stringify(updatedConfig, null, 2),
            'utf-8'
          );
        }

        notifyTenantUpdate(tenantId);
        return res.json({
          saved: true,
          snapshot: buildSnapshotForTenant(tenantId),
        });
      } catch (err) {
        console.error('[CONFIG SAVE ERROR]', err);
        return res.status(500).json({
          error: 'CONFIG_SAVE_FAILED',
          message: 'No se pudo guardar la configuración del catálogo.',
        });
      }
    }
  );

  // GET /api/dashboard/whatsapp/status — Estado de pasarela WhatsApp
  router.get(
    '/whatsapp/status',
    requireAuth,
    async (req: Request, res: Response) => {
      const driverParam = req.query.driver as
        | 'CLOUD_API'
        | 'EVOLUTION'
        | undefined;
      if (
        driverParam &&
        ['CLOUD_API', 'EVOLUTION'].includes(driverParam) &&
        req.auth!.role === 'SUPER_ADMIN'
      ) {
        setWhatsAppDriver(driverParam);
        broadcastToTenant(
          req.auth!.effectiveTenantId,
          buildSnapshotForTenant(req.auth!.effectiveTenantId as VerticalId)
        );
      }
      const status = await getWhatsAppProvider().getStatusAndQr();
      return res.json(status);
    }
  );

  return router;
}