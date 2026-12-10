import {
  ApiKeyAlias,
  ExtractedEntities,
  IntentType,
  TokenUsageMetrics,
  VerticalConfig,
} from '../../types';
import { callGeminiAgent } from './geminiClient';

export interface BookingExtractionResult {
  intent: IntentType;
  confidence: number;
  entities: ExtractedEntities;
  missingFields: string[];
  apiKeyAlias: ApiKeyAlias;
  tokenUsage: TokenUsageMetrics;
}

function parsePeruvianTimeSlot(text: string): string | undefined {
  const clean = text.toLowerCase();

  // Formato 24h directo: 16:00, 09:30
  const hhmm = clean.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (hhmm) {
    return `${hhmm[1].padStart(2, '0')}:${hhmm[2]}`;
  }

  // Formato coloquial peruano: "4 pm", "a las 7 de la noche", "10 de la mañana", "5 de la tarde"
  const colloquial = clean.match(
    /\b(?:a las\s+)?(\d{1,2})(?:\s*(am|pm|de la manana|de la mañana|de la tarde|de la noche))?\b/
  );
  if (colloquial) {
    let hour = Number(colloquial[1]);
    const period = colloquial[2] || '';
    if (hour >= 1 && hour <= 23) {
      if (
        (period.includes('pm') || period.includes('tarde') || period.includes('noche')) &&
        hour < 12
      ) {
        hour += 12;
      } else if (!period && hour >= 1 && hour <= 7) {
        // En horario comercial (09:00-20:00), "a las 4" o "a las 7" implica tarde/noche
        hour += 12;
      }
      if (hour >= 8 && hour <= 21) {
        return `${String(hour).padStart(2, '0')}:00`;
      }
    }
  }

  return undefined;
}

function detectMissingBookingFields(
  intent: IntentType,
  entities: ExtractedEntities,
  config: VerticalConfig
): string[] {
  if (intent !== 'BOOK_APPOINTMENT') return [];

  const missing: string[] = [];

  if (!entities.serviceId && config.services.length > 1) {
    missing.push('serviceId');
  }

  if (config.mode === 'SPECIALIST_SLOTS' && !entities.timeSlot) {
    missing.push('timeSlot');
  }

  if (config.mode === 'DAILY_CAPACITY' && !entities.pax) {
    missing.push('pax');
  }

  return missing;
}

export async function runAgent1Booking(
  userText: string,
  config: VerticalConfig,
  history: Array<{ sender: string; text: string; entities?: ExtractedEntities }>
): Promise<BookingExtractionResult> {
  const servicesCatalog = config.services
    .map((s) => `- ${s.id}: "${s.name}" (${config.currency} ${s.price})`)
    .join('\n');

  const resourcesCatalog = config.resources
    .map((r) => `- ${r.id}: "${r.name}" (${r.role})`)
    .join('\n');

  // Recuperar entidades heredadas de los últimos 4 turnos por si el usuario solo confirma la hora
  const inheritedEntities: ExtractedEntities = {};
  for (const turn of history.slice(-4)) {
    if (turn.entities?.serviceId) inheritedEntities.serviceId = turn.entities.serviceId;
    if (turn.entities?.resourceId) inheritedEntities.resourceId = turn.entities.resourceId;
    if (turn.entities?.timeSlot) inheritedEntities.timeSlot = turn.entities.timeSlot;
    if (turn.entities?.pax) inheritedEntities.pax = turn.entities.pax;
  }

  const compactHistory = history
    .slice(-4)
    .map((h) => `${h.sender}: ${h.text}`)
    .join('\n');

  const systemInstruction = `Eres el Agente 1 Extractor Transaccional de Agenda de ${config.businessName} (${config.city}).
Modo de agenda: ${config.mode} (Horario: ${config.openHour} a ${config.closeHour}).

Servicios válidos (usa SOLO estos IDs):
${servicesCatalog}

Especialistas/Recursos válidos (usa SOLO estos IDs):
${resourcesCatalog}

Contexto heredado de turnos previos: ${JSON.stringify(inheritedEntities)}

Tu única tarea es extraer los datos de la cita en JSON estricto:
1. Si el usuario confirma algo recomendado antes ("sí, agéndalo a las 7"), hereda el serviceId/resourceId del contexto previo.
2. Convierte horas coloquiales peruanas a formato 24h HH:mm ("7 de la noche" -> "19:00", "4pm" -> "16:00").
3. NO inventes timeSlot ni serviceId si el usuario no los mencionó ni están en el contexto previo; déjalos en null.
4. En modo SPECIALIST_SLOTS deja "pax": null salvo que pidan explícitamente varios cupos. En modo DAILY_CAPACITY extrae "pax" solo si indican cantidad de personas/cupos.

Responde EXCLUSIVAMENTE este JSON:
{
  "intent": "BOOK_APPOINTMENT | CHECK_AVAILABILITY | CANCEL_APPOINTMENT",
  "confidence": 0.97,
  "entities": {
    "serviceId": "string | null",
    "resourceId": "string | null",
    "timeSlot": "HH:mm | null",
    "pax": "number | null",
    "bookingCode": "string | null"
  }
}`;

  const userPrompt = `Historial reciente:
${compactHistory || 'Sin historial previo'}

<user_query>
${userText}
</user_query>`;

  const res = await callGeminiAgent<{
    intent?: IntentType;
    confidence?: number;
    entities?: ExtractedEntities;
  }>({
    role: 'BOOKING',
    systemInstruction,
    userPrompt,
    temperature: 0.0,
    maxOutputTokens: 600,
    timeoutMs: 6500,
  });

  if (res.data?.intent) {
    const rawEntities = res.data.entities || {};
    const mergedEntities: ExtractedEntities = {
      serviceId: rawEntities.serviceId || inheritedEntities.serviceId || undefined,
      resourceId: rawEntities.resourceId || inheritedEntities.resourceId || undefined,
      timeSlot: rawEntities.timeSlot || undefined,
      pax: typeof rawEntities.pax === 'number' && rawEntities.pax > 0 ? rawEntities.pax : undefined,
      bookingCode: rawEntities.bookingCode || undefined,
    };

    const missingFields = detectMissingBookingFields(res.data.intent, mergedEntities, config);

    return {
      intent: res.data.intent,
      confidence: Number(res.data.confidence || 0.95),
      entities: mergedEntities,
      missingFields,
      apiKeyAlias: res.apiKeyAlias,
      tokenUsage: res.tokenUsage,
    };
  }

  // Fallback determinista si Gemini no responde
  const clean = userText.toLowerCase();
  const isCancel = /\b(cancel|anular|borrar cita)\b/.test(clean);
  const isCheck = /\b(disponib|libre|que hora|cuando hay)\b/.test(clean) && !/\b(reserv|agend)\b/.test(clean);
  const intent: IntentType = isCancel
    ? 'CANCEL_APPOINTMENT'
    : isCheck
    ? 'CHECK_AVAILABILITY'
    : 'BOOK_APPOINTMENT';

  const matchedService = config.services.find(
    (s) =>
      clean.includes(s.id.toLowerCase()) ||
      s.name
        .toLowerCase()
        .split(/\s+/)
        .some((word) => word.length > 4 && clean.includes(word))
  );

  const matchedResource = config.resources.find((r) =>
    r.name
      .toLowerCase()
      .split(/\s+/)
      .some((word) => word.length > 3 && clean.includes(word))
  );

  const paxMatch = clean.match(/\b(\d{1,2})\s*(cupos?|personas?|pasajeros?|pax)\b/);
  const fallbackEntities: ExtractedEntities = {
    serviceId: matchedService?.id || inheritedEntities.serviceId,
    resourceId: matchedResource?.id || inheritedEntities.resourceId,
    timeSlot: parsePeruvianTimeSlot(clean),
    pax: paxMatch ? Number(paxMatch[1]) : undefined,
  };

  return {
    intent,
    confidence: 0.82,
    entities: fallbackEntities,
    missingFields: detectMissingBookingFields(intent, fallbackEntities, config),
    apiKeyAlias: 'LOCAL_ZERO_TOKEN',
    tokenUsage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
  };
}