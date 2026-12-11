import 'dotenv/config';
import { StorageProvider } from './db/storageProvider';
import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
import express from 'express';
import cors from 'cors';
import { BookingEngine } from './engine/bookingEngine';
import { HandoffManager } from './engine/handoffManager';
import { NluRouter } from './engine/nluRouter';
import { getWhatsAppProvider } from './adapters/whatsapp';
import { createWebhookRoutes } from './routes/webhook.routes';
import { createDashboardRoutes } from './routes/dashboard.routes';
import { createAuthRoutes } from './routes/auth.routes';
import { broadcastToTenant } from './middleware/tenantSseBus';
import {
  Booking,
  ChatMessage,
  ConversationSummary,
  HandoffRecord,
  VerticalConfig,
  VerticalId,
} from './types';

const app = express();
const PORT = Number(process.env.PORT) || 4000;

const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim())
  : true;

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
app.use(express.json());

const storage = new StorageProvider();
const state = storage.getState();

function loadConfig(verticalId?: VerticalId): VerticalConfig {
  return storage.getConfig(verticalId);
}

function persistState(): void {
  storage.persistFullState();
}

const bookingEngine = new BookingEngine(
  () => state.bookings,
  (bookings: Booking[]) => {
    state.bookings = bookings;
    persistState();
  }
);

const handoffManager = new HandoffManager(
  () => state.handoffs,
  (handoffs: Record<string, HandoffRecord>) => {
    state.handoffs = handoffs;
    persistState();
  }
);

const nluRouter = new NluRouter();
const sseClients = new Set<express.Response>();

function registerSseClient(res: express.Response): void {
  sseClients.add(res);
  res.on('close', () => {
    sseClients.delete(res);
  });
}

function buildSsePayload() {
  const config = loadConfig(state.activeVertical);
  const date = bookingEngine.getTodayDateString();
  const schedule = bookingEngine.getScheduleMatrix(config, date);
  const activeBookings = state.bookings.filter(
    (b) => b.verticalId === config.id && b.status === 'CONFIRMED'
  );
  const verticalMessages = state.messages.filter((m) => m.verticalId === config.id);
  const activeHandoffs = handoffManager.getActiveHandoffs();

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
      aiAutomationRate:
        verticalMessages.length > 0
          ? Math.max(85, 100 - activeHandoffs.length * 8)
          : 100,
    },
    schedule,
    bookings: activeBookings,
    messages: verticalMessages.slice(-40),
    handoffs: activeHandoffs,
    whatsappDriver: getWhatsAppProvider().getDriverName(),
  };
}

function broadcastState(): void {
  persistState();
  const payload = `data: ${JSON.stringify(buildSsePayload())}\n\n`;
  for (const client of sseClients) {
    client.write(payload);
  }
}

const processedWamids = new Set<string>();

function resolveTargetVertical(payload: {
  phoneNumberId?: string;
  verticalId?: VerticalId;
}): VerticalId {
  if (payload.verticalId && ['barberia', 'salon-belleza', 'turismo'].includes(payload.verticalId)) {
    return payload.verticalId;
  }

  return storage.resolveVerticalByPhoneNumberId(payload.phoneNumberId?.trim());
}

function emitTenantSnapshot(tenantId: VerticalId): void {
  const config = loadConfig(tenantId);
  const date = bookingEngine.getTodayDateString();
  const schedule = bookingEngine.getScheduleMatrix(config, date);
  const activeBookings = state.bookings.filter(
    (b) => b.verticalId === tenantId && b.status === 'CONFIRMED'
  );
  const verticalMessages = state.messages.filter((m) => m.verticalId === tenantId);
  const activeHandoffs = handoffManager.getActiveHandoffs(tenantId);
  const handoffMap = new Map(activeHandoffs.map((h) => [h.phone, h]));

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

  const conversations = Array.from(convMap.values()).sort(
    (a, b) => new Date(b.lastTimestamp).getTime() - new Date(a.lastTimestamp).getTime()
  );

  const totalRevenue = activeBookings.reduce((sum, b) => sum + b.price, 0);
  const totalSlots = schedule.reduce((sum, s) => sum + s.totalCapacity, 0);
  const availableSlots = schedule.reduce((sum, s) => sum + s.remainingCapacity, 0);
  const occupancyRate =
    totalSlots > 0 ? Math.round(((totalSlots - availableSlots) / totalSlots) * 100) : 0;

  broadcastToTenant(tenantId, {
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
  });
}

// Orquestador Conversacional End-to-End (Multi-Tenant + Memoria 4 Turnos + BANT + Handoff)
async function processIncomingWhatsAppMessage(payload: {
  phone: string;
  name: string;
  text: string;
  phoneNumberId?: string;
  wamid?: string;
  verticalId?: VerticalId;
}): Promise<{ replyText: string; pausedByHandoff: boolean; duplicate?: boolean }> {
  // 0. Idempotencia por wamid (evita mensajes o citas duplicadas ante reintentos de Meta)
  if (payload.wamid) {
    if (processedWamids.has(payload.wamid)) {
      return { replyText: '', pausedByHandoff: false, duplicate: true };
    }
    processedWamids.add(payload.wamid);
    if (processedWamids.size > 1000) {
      const oldest = processedWamids.values().next().value;
      if (oldest) processedWamids.delete(oldest);
    }
  }

  const cleanPhone = payload.phone.replace(/\D/g, '');
  const targetVertical = resolveTargetVertical(payload);
  const config = loadConfig(targetVertical);

  // 1. Recuperar ventana de 4 turnos aislada por negocio y cliente
  const recentHistory = state.messages
    .filter((m) => m.verticalId === config.id && m.customerPhone.replace(/\D/g, '') === cleanPhone)
    .slice(-4)
    .map((m) => ({
      sender: m.sender,
      text: m.text,
      intent: m.intent,
      entities: m.entities,
    }));

  const liveMatrix = bookingEngine.getScheduleMatrix(config);
  const availableSlotsSummary =
    config.mode === 'DAILY_CAPACITY'
      ? liveMatrix
          .map((s) => `• ${s.resourceName}: ${s.remainingCapacity} cupos libres`)
          .join('\n')
      : config.resources
          .map((res) => {
            const free = liveMatrix
              .filter((m) => m.resourceId === res.id && m.available)
              .map((m) => m.timeSlot)
              .slice(0, 4);
            return `• ${res.name}: ${free.length > 0 ? free.join(', ') : 'Sin cupos'}`;
          })
          .join('\n');

  const nlu = await nluRouter.analyzeMessage(payload.text, config, {
    history: recentHistory,
    customerName: payload.name,
    customerPhone: cleanPhone,
    availableSlotsSummary,
  });

  const incomingMsg: ChatMessage = {
    id: `MSG-${Date.now()}-IN`,
    verticalId: config.id,
    customerPhone: cleanPhone,
    customerName: payload.name,
    sender: 'CUSTOMER',
    text: payload.text,
    intent: nlu.intent,
    confidence: nlu.confidence,
    engineUsed: nlu.engineUsed,
    entities: nlu.entities,
    leadScore: nlu.bant?.score,
    leadTemperature: nlu.bant?.temperature,
    bant: nlu.bant,
    tokenUsage: nlu.tokenUsage,
    agentUsed: nlu.agentUsed,
    apiKeyAlias: nlu.apiKeyAlias,
    missingFields: nlu.missingFields,
    timestamp: new Date().toISOString(),
  };

  state.messages.push(incomingMsg);

  // 2. Verificar si este cliente específico tiene Human Handoff activo en este negocio
  if (handoffManager.isPaused(config.id, cleanPhone)) {
    persistState();
    broadcastState();
    emitTenantSnapshot(config.id);
    return {
      replyText: '[IA en pausa por Human Handoff activo — Esperando respuesta del operador]',
      pausedByHandoff: true,
    };
  }

  let replyText = '';
  const whatsapp = getWhatsAppProvider();

  // 3. Cumplimiento Ley N° 29733 (Baja ARCO)
  if (nlu.arcoOptOut) {
    handoffManager.activateHandoff(config.id, cleanPhone, 'Baja ARCO solicitada por el usuario');
    replyText =
      nlu.advisoryReply ||
      'Tus datos han sido excluidos de nuestros seguimientos automáticos conforme a la Ley N° 29733.';
    await whatsapp.sendText(cleanPhone, replyText);
  } else {
    // 4. Ejecutar acción según intención detectada
    switch (nlu.intent) {
      case 'GREETING': {
        replyText = nlu.advisoryReply || config.greeting;
        await whatsapp.sendButtons(cleanPhone, replyText, [
          { id: 'btn_services', title: 'Ver Precios S/' },
          { id: 'btn_slots', title: 'Ver Horarios Hoy' },
          { id: 'btn_book', title: 'Reservar Ahora' },
        ]);
        break;
      }

      case 'LIST_SERVICES': {
        const listLines = config.services
          .map(
            (s, idx) =>
              `*${idx + 1}. ${s.name}* — *${config.currency} ${s.price}*\n   _${s.description}_`
          )
          .join('\n\n');
        replyText = `📋 *Catálogo de Servicios en ${config.businessName}:*\n\n${listLines}\n\n¿Cuál de estos servicios te gustaría agendar hoy? Indica el servicio y tu hora preferida.`;
        await whatsapp.sendText(cleanPhone, replyText);
        break;
      }

      case 'CHECK_AVAILABILITY': {
        const matrix = bookingEngine.getScheduleMatrix(config);
        if (config.mode === 'DAILY_CAPACITY') {
          const summary = matrix
            .map(
              (slot) =>
                `• *${slot.resourceName}*: *${slot.remainingCapacity} cupos libres* (de ${slot.totalCapacity})`
            )
            .join('\n');
          replyText = `🌋 *Disponibilidad de Cupos para Hoy (${bookingEngine.getTodayDateString()}):*\n\n${summary}\n\nEscribe por ejemplo: _"Quiero reservar 2 cupos para el Colca"_ para confirmar al instante.`;
        } else {
          const byResource = config.resources
            .map((res) => {
              const freeHours = matrix
                .filter((m) => m.resourceId === res.id && m.available)
                .map((m) => m.timeSlot)
                .slice(0, 5);
              return `👤 *${res.name}* (${res.role}):\n   🕒 Libres: ${
                freeHours.length > 0 ? freeHours.join(', ') : 'Agenda llena'
              }`;
            })
            .join('\n\n');
          replyText = `📅 *Horarios Disponibles Hoy en ${config.businessName}:*\n\n${byResource}\n\nIndícame con quién y a qué hora deseas agendar (ej. _"Reserva a las 16:00"_).`;
        }
        await whatsapp.sendText(cleanPhone, replyText);
        break;
      }

      case 'BOOK_APPOINTMENT': {
        const bookingResult = bookingEngine.createBooking({
          config,
          customerPhone: cleanPhone,
          customerName: payload.name,
          serviceId: nlu.entities.serviceId,
          resourceId: nlu.entities.resourceId,
          timeSlot: nlu.entities.timeSlot,
          pax: nlu.entities.pax,
        });
        replyText = bookingResult.message;
        await whatsapp.sendText(cleanPhone, replyText);
        break;
      }

      case 'CANCEL_APPOINTMENT': {
        const cancelResult = bookingEngine.cancelLastBookingByPhone(config, cleanPhone);
        replyText = cancelResult.message;
        await whatsapp.sendText(cleanPhone, replyText);
        break;
      }

      case 'HUMAN_HANDOFF': {
        handoffManager.activateHandoff(
          config.id,
          cleanPhone,
          'Solicitado por el cliente durante la conversación'
        );
        replyText = `👨‍💻 He transferido tu chat a un supervisor humano de *${config.businessName}*. En breve te atenderá personalmente por esta misma vía (IA pausada por 30 min para tu número).`;
        await whatsapp.sendText(cleanPhone, replyText);
        break;
      }

      case 'RECOMMENDATION':
      case 'GENERAL_QUERY':
      default: {
        replyText =
          nlu.advisoryReply ||
          `Soy el asistente inteligente de *${config.businessName}* (${config.city}). Puedo ayudarte a:\n\n1️⃣ Consultar precios en Soles (${config.currency})\n2️⃣ Revisar disponibilidad en vivo\n3️⃣ Agendar tu cita o tour automáticamente (ej. _"Quiero reservar hoy a las 16:00"_).`;
        await whatsapp.sendText(cleanPhone, replyText);
        break;
      }
    }
  }

  const botMsg: ChatMessage = {
    id: `MSG-${Date.now()}-BOT`,
    verticalId: config.id,
    customerPhone: cleanPhone,
    customerName: payload.name,
    sender: 'BOT',
    text: replyText,
    intent: nlu.intent,
    confidence: nlu.confidence,
    engineUsed: nlu.engineUsed,
    entities: nlu.entities,
    leadScore: nlu.bant?.score,
    leadTemperature: nlu.bant?.temperature,
    bant: nlu.bant,
    tokenUsage: nlu.tokenUsage,
    agentUsed: nlu.agentUsed,
    apiKeyAlias: nlu.apiKeyAlias,
    missingFields: nlu.missingFields,
    timestamp: new Date().toISOString(),
  };

  state.messages.push(botMsg);
  persistState();
  broadcastState();
  emitTenantSnapshot(config.id);

  if (!nlu.arcoOptOut) {
    nluRouter.triggerAsyncBant({
      text: payload.text,
      replyText,
      config,
      history: recentHistory,
      customerName: payload.name,
      customerPhone: cleanPhone,
      onComplete: (bantEval) => {
        const targetIn = state.messages.find((m) => m.id === incomingMsg.id);
        const targetBot = state.messages.find((m) => m.id === botMsg.id);
        if (targetIn) {
          targetIn.leadScore = bantEval.bant.score;
          targetIn.leadTemperature = bantEval.bant.temperature;
          targetIn.bant = bantEval.bant;
          targetIn.bantEvaluatedBy = 'AGENTE_3_BANT_ASYNC';
        }
        if (targetBot) {
          targetBot.leadScore = bantEval.bant.score;
          targetBot.leadTemperature = bantEval.bant.temperature;
          targetBot.bant = bantEval.bant;
          targetBot.bantEvaluatedBy = 'AGENTE_3_BANT_ASYNC';
          targetBot.handoffSummary = bantEval.bant.executiveSummary;
          if (targetBot.tokenUsage) {
            targetBot.tokenUsage = {
              promptTokens: targetBot.tokenUsage.promptTokens + bantEval.tokenUsage.promptTokens,
              completionTokens:
                targetBot.tokenUsage.completionTokens + bantEval.tokenUsage.completionTokens,
              totalTokens: targetBot.tokenUsage.totalTokens + bantEval.tokenUsage.totalTokens,
            };
          }
        }
        persistState();
        broadcastState();
        emitTenantSnapshot(config.id);
      },
    });
  }

  return { replyText, pausedByHandoff: false };
}

// Montaje de rutas
app.use('/api/auth', createAuthRoutes());
app.use('/api/webhooks', createWebhookRoutes(processIncomingWhatsAppMessage));
app.use(
  '/api/dashboard',
  createDashboardRoutes({
    getState: () => storage.getState(),
    getConfig: (verticalId?: VerticalId) => loadConfig(verticalId || state.activeVertical),
    setActiveVertical: (verticalId: VerticalId) => {
      return storage.setActiveVertical(verticalId);
    },
    bookingEngine,
    handoffManager,
    appendMessage: (msg: ChatMessage) => {
      state.messages.push(msg);
      persistState();
    },
    processIncomingWhatsAppMessage,
    registerSseClient,
    broadcastState,
  })
);

app.get('/privacy', (_req, res) => {
  res
    .status(200)
    .send('<h1>Política de Privacidad — KIPU AI</h1><p>Tratamiento de datos exclusivamente para gestión de citas mediante WhatsApp Business API.</p>');
});
app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'kipu-ai-wm03b',
    timestamp: new Date().toISOString(),
  });
});

storage.init().then(() => {
  app.listen(PORT, () => {
    console.log(`[KIPU AI — WM-03-B] Backend activo en http://localhost:${PORT}`);
    console.log(`[KIPU AI — WM-03-B] Base de Datos: ${storage.getDriverName()}`);
    console.log(`[KIPU AI — WM-03-B] Rubro inicial: ${state.activeVertical.toUpperCase()}`);
  });
});