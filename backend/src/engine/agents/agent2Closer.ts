import {
  ApiKeyAlias,
  ExtractedEntities,
  TokenUsageMetrics,
  VerticalConfig,
} from '../../types';
import { callGeminiAgent } from './geminiClient';

export interface CloserInput {
  userText: string;
  config: VerticalConfig;
  history: Array<{ sender: string; text: string }>;
  availableSlotsSummary: string;
  rescueMode?: {
    partialEntities: ExtractedEntities;
    missingFields: string[];
  };
}

export interface CloserResult {
  replyText: string;
  recommendedServiceId?: string;
  recommendedResourceId?: string;
  apiKeyAlias: ApiKeyAlias;
  tokenUsage: TokenUsageMetrics;
}

export async function runAgent2Closer(input: CloserInput): Promise<CloserResult> {
  const { userText, config, history, availableSlotsSummary, rescueMode } = input;

  const fullCatalog = config.services
    .map(
      (s) =>
        `• ID "${s.id}" | ${s.name} — ${config.currency} ${s.price} (${s.durationMinutes} min): ${s.description}`
    )
    .join('\n');

  const specialists = config.resources
    .map((r) => `• ID "${r.id}" | ${r.name} — ${r.role}`)
    .join('\n');

  const compactHistory = history
    .slice(-4)
    .map((h) => `${h.sender}: ${h.text}`)
    .join('\n');

  const taskDirective = rescueMode
    ? `MODO RESCATE DE RESERVA INCOMPLETA (Posta desde Agente 1):
El cliente ya mostró intención de reservar (${JSON.stringify(rescueMode.partialEntities)}), pero faltan estos datos obligatorios: ${rescueMode.missingFields.join(', ')}.
1. Valida con entusiasmo el servicio o especialista que ya eligió (si existe).
2. Pídele de forma directa y amable el dato que falta (${rescueMode.missingFields.includes('timeSlot') ? 'la hora exacta' : rescueMode.missingFields.includes('pax') ? 'la cantidad de personas/cupos' : 'el servicio deseado'}).
3. Ofrécele 2 o 3 opciones reales de la disponibilidad actual para que responda con un simple mensaje y cierre la cita.`
    : `MODO ASESOR CONSULTIVO Y CLOSER:
1. Analiza la necesidad del cliente y recomiéndale el servicio ideal del catálogo con su precio exacto en ${config.currency}.
2. Menciona al especialista o salida recomendada si aporta valor.
3. Cierra SIEMPRE con una pregunta de acción proponiendo horarios/cupos reales disponibles hoy.`;

  const systemInstruction = `${config.nluSystemPrompt}
Negocio: ${config.businessName} (${config.city}). Moneda: ${config.currency}.

Catálogo Oficial:
${fullCatalog}

Especialistas / Recursos:
${specialists}

Disponibilidad Real en Vivo Hoy:
${availableSlotsSummary}

${taskDirective}

Reglas estrictas:
- Usa formato limpio de WhatsApp (*negritas* para precios y nombres de servicios).
- Sé conciso (máximo 450 caracteres), cálido y persuasivo. Nunca inventes precios ni horarios que no estén en la disponibilidad real.

Responde EXCLUSIVAMENTE este JSON:
{
  "replyText": "Mensaje comercial listo para enviar por WhatsApp",
  "recommendedServiceId": "string | null",
  "recommendedResourceId": "string | null"
}`;

  const userPrompt = `Historial reciente:
${compactHistory || 'Sin historial previo'}

<user_query>
${userText}
</user_query>`;

  const res = await callGeminiAgent<{
    replyText?: string;
    recommendedServiceId?: string | null;
    recommendedResourceId?: string | null;
  }>({
    role: 'CLOSER',
    systemInstruction,
    userPrompt,
    temperature: 0.3,
    maxOutputTokens: 800,
    timeoutMs: 7500,
  });

  if (res.data?.replyText) {
    return {
      replyText: res.data.replyText,
      recommendedServiceId: res.data.recommendedServiceId || undefined,
      recommendedResourceId: res.data.recommendedResourceId || undefined,
      apiKeyAlias: res.apiKeyAlias,
      tokenUsage: res.tokenUsage,
    };
  }

  // Fallback determinista consultivo si Gemini falla
  const topService =
    config.services.find((s) => s.id === rescueMode?.partialEntities.serviceId) ||
    config.services[config.services.length - 1] ||
    config.services[0];
  const topResource =
    config.resources.find((r) => r.id === rescueMode?.partialEntities.resourceId) ||
    config.resources[0];

  if (rescueMode) {
    const missingLabel = rescueMode.missingFields.includes('timeSlot')
      ? '¿a qué hora te gustaría agendarlo hoy?'
      : rescueMode.missingFields.includes('pax')
      ? '¿para cuántas personas deseas separar cupo?'
      : '¿qué servicio te gustaría reservar?';

    return {
      replyText: `¡Excelente elección! Para confirmar tu reserva de *${topService.name}* (*${config.currency} ${topService.price}*), indícame ${missingLabel}\n\n${availableSlotsSummary}`,
      recommendedServiceId: topService.id,
      recommendedResourceId: topResource?.id,
      apiKeyAlias: 'LOCAL_ZERO_TOKEN',
      tokenUsage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
    };
  }

  return {
    replyText: `Por lo que buscas en *${config.businessName}*, te recomiendo *${topService.name}* (*${config.currency} ${topService.price}*)${
      topResource ? ` con *${topResource.name}*` : ''
    }: ${topService.description}\n\n¿Te gustaría reservarlo hoy? Indícame a qué hora te queda bien.`,
    recommendedServiceId: topService.id,
    recommendedResourceId: topResource?.id,
    apiKeyAlias: 'LOCAL_ZERO_TOKEN',
    tokenUsage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
  };
}