import { ApiKeyAlias, IntentType, TokenUsageMetrics, VerticalConfig } from '../../types';
import { callGeminiAgent } from './geminiClient';

export type SwarmRoute = 'DIRECT_RESPONSE' | 'ROUTE_BOOKING' | 'ROUTE_CLOSER' | 'ROUTE_HANDOFF';

export interface GatekeeperDecision {
  route: SwarmRoute;
  intent: IntentType;
  confidence: number;
  arcoOptOut?: boolean;
  advisoryReply?: string;
  apiKeyAlias: ApiKeyAlias;
  tokenUsage: TokenUsageMetrics;
}

const ZERO_TOKENS: TokenUsageMetrics = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[¡!¿?.,;:]+/g, ' ')
    .trim();
}

export async function runAgent0Gatekeeper(
  userText: string,
  config: VerticalConfig,
  history: Array<{ sender: string; text: string; intent?: string }>
): Promise<GatekeeperDecision> {
  const clean = normalizeText(userText);

  // 1. Cumplimiento Ley N° 29733 (Derecho ARCO de oposición / baja inmediata en 0 ms)
  if (
    clean === 'baja' ||
    clean === 'stop' ||
    clean === 'no molestar' ||
    clean === 'cancelar suscripcion'
  ) {
    return {
      route: 'DIRECT_RESPONSE',
      intent: 'HUMAN_HANDOFF',
      confidence: 1.0,
      arcoOptOut: true,
      advisoryReply:
        '✅ Hemos registrado tu solicitud de *BAJA* conforme a la Ley N° 29733. Tus datos quedan excluidos de seguimientos automáticos.',
      apiKeyAlias: 'LOCAL_ZERO_TOKEN',
      tokenUsage: ZERO_TOKENS,
    };
  }

  // 2. Saludos puros en 0 ms (sin gastar cuota de API)
  const pureGreetings = [
    'hola',
    'ola',
    'buenas',
    'buenos dias',
    'buenas tardes',
    'buenas noches',
    'hola buenas',
    'info',
    'informacion',
    'empezar',
  ];
  if (pureGreetings.includes(clean)) {
    return {
      route: 'DIRECT_RESPONSE',
      intent: 'GREETING',
      confidence: 0.99,
      apiKeyAlias: 'LOCAL_ZERO_TOKEN',
      tokenUsage: ZERO_TOKENS,
    };
  }

  // 3. Solicitud directa de precios / catálogo en 0 ms
  const directCatalogTriggers = [
    'precios',
    'precio',
    'ver precios',
    'ver precios s',
    'catalogo',
    'servicios',
    'tarifas',
    'lista de precios',
    'cuanto cuesta',
    'que servicios tienen',
  ];
  if (directCatalogTriggers.includes(clean)) {
    return {
      route: 'DIRECT_RESPONSE',
      intent: 'LIST_SERVICES',
      confidence: 0.98,
      apiKeyAlias: 'LOCAL_ZERO_TOKEN',
      tokenUsage: ZERO_TOKENS,
    };
  }

  // 4. Consulta general de horarios / cupos en 0 ms
  const directAvailabilityTriggers = [
    'horarios',
    'ver horarios',
    'ver horarios hoy',
    'disponibilidad',
    'cupos',
    'que horarios tienen',
    'atienden hoy',
  ];
  if (directAvailabilityTriggers.includes(clean)) {
    return {
      route: 'DIRECT_RESPONSE',
      intent: 'CHECK_AVAILABILITY',
      confidence: 0.97,
      apiKeyAlias: 'LOCAL_ZERO_TOKEN',
      tokenUsage: ZERO_TOKENS,
    };
  }

  // 5. Escalación humana explícita en 0 ms
  if (
    /\b(humano|asesor|persona|supervisor|operador|queja|reclamo|molesto)\b/.test(clean)
  ) {
    return {
      route: 'ROUTE_HANDOFF',
      intent: 'HUMAN_HANDOFF',
      confidence: 0.98,
      apiKeyAlias: 'LOCAL_ZERO_TOKEN',
      tokenUsage: ZERO_TOKENS,
    };
  }

  // 6. Clasificación ultraligera con IA (KEY_ROUTER) para mensajes compuestos o con contexto previo
  const lastBotIntent = [...history].reverse().find((h) => h.sender === 'BOT')?.intent;
  const compactHistory = history
    .slice(-4)
    .map((h) => `${h.sender}: ${h.text}`)
    .join('\n');

  const systemInstruction = `Eres el Agente 0 Enrutador de ${config.businessName}.
Clasifica el mensaje del cliente en una sola ruta operativa JSON:
- "ROUTE_BOOKING": quiere agendar/reservar cita o cupo, confirmar una hora/servicio recomendado previamente, cancelar una cita, o consultar disponibilidad específica.
- "ROUTE_CLOSER": pide recomendaciones ("qué me recomiendas", "qué corte/servicio me conviene"), hace preguntas abiertas sobre servicios, duración, ubicación o dudas comerciales.
- "ROUTE_HANDOFF": exige hablar con un humano o presenta un reclamo.

Responde EXCLUSIVAMENTE este JSON:
{"route":"ROUTE_BOOKING|ROUTE_CLOSER|ROUTE_HANDOFF","intent":"BOOK_APPOINTMENT|CHECK_AVAILABILITY|CANCEL_APPOINTMENT|RECOMMENDATION|GENERAL_QUERY|HUMAN_HANDOFF","confidence":0.95}`;

  const userPrompt = `Historial reciente (último intent bot: ${lastBotIntent || 'NINGUNO'}):
${compactHistory || 'Sin historial previo'}

<user_query>
${userText}
</user_query>`;

  const res = await callGeminiAgent<{
    route?: SwarmRoute;
    intent?: IntentType;
    confidence?: number;
  }>({
    role: 'ROUTER',
    systemInstruction,
    userPrompt,
    temperature: 0.0,
    maxOutputTokens: 300,
    timeoutMs: 5000,
  });

  if (res.data?.route && res.data?.intent) {
    return {
      route: res.data.route,
      intent: res.data.intent,
      confidence: Number(res.data.confidence || 0.9),
      apiKeyAlias: res.apiKeyAlias,
      tokenUsage: res.tokenUsage,
    };
  }

  // Respaldo determinista si la API no responde
  const isBookingKeyword =
    /\b(reserv|agend|cita|turno|hora|cupo|cancel|anular|las \d|a las|pm|am|hoy|manana)\b/.test(
      clean
    ) || lastBotIntent === 'RECOMMENDATION';

  return {
    route: isBookingKeyword ? 'ROUTE_BOOKING' : 'ROUTE_CLOSER',
    intent: isBookingKeyword ? 'BOOK_APPOINTMENT' : 'RECOMMENDATION',
    confidence: 0.78,
    apiKeyAlias: 'LOCAL_ZERO_TOKEN',
    tokenUsage: ZERO_TOKENS,
  };
}