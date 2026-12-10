import {
  ExtractedEntities,
  NluResult,
  TokenUsageMetrics,
  VerticalConfig,
} from '../../types';
import { runAgent0Gatekeeper } from './agent0Gatekeeper';
import { runAgent1Booking } from './agent1Booking';
import { runAgent2Closer } from './agent2Closer';
import { BantAsyncResult, runAgent3BantAsync } from './agent3BantAsync';

export interface SwarmAnalyzeOptions {
  history?: Array<{
    sender: string;
    text: string;
    intent?: string;
    entities?: ExtractedEntities;
  }>;
  customerName?: string;
  customerPhone?: string;
  availableSlotsSummary?: string;
}

function sumTokens(a: TokenUsageMetrics, b: TokenUsageMetrics): TokenUsageMetrics {
  return {
    promptTokens: a.promptTokens + b.promptTokens,
    completionTokens: a.completionTokens + b.completionTokens,
    totalTokens: a.totalTokens + b.totalTokens,
  };
}

export class SwarmOrchestrator {
  public async analyzeMessage(
    userText: string,
    config: VerticalConfig,
    options: SwarmAnalyzeOptions = {}
  ): Promise<NluResult> {
    const history = options.history || [];
    const availableSlotsSummary =
      options.availableSlotsSummary ||
      `Horario de atención: ${config.openHour} a ${config.closeHour}.`;

    // 1. AGENTE 0: Gatekeeper & Enrutador (0 ms en reglas exactas o KEY_ROUTER)
    const gate = await runAgent0Gatekeeper(userText, config, history);
    let totalTokens = { ...gate.tokenUsage };

    if (gate.route === 'DIRECT_RESPONSE' || gate.route === 'ROUTE_HANDOFF') {
      return {
        intent: gate.intent,
        confidence: gate.confidence,
        entities: {},
        advisoryReply: gate.advisoryReply,
        arcoOptOut: gate.arcoOptOut,
        engineUsed:
          gate.apiKeyAlias === 'LOCAL_ZERO_TOKEN' ? 'DETERMINISTIC_RULES' : 'GEMINI_2_5_FLASH',
        agentUsed: 'AGENTE_0_GATEKEEPER',
        apiKeyAlias: gate.apiKeyAlias,
        tokenUsage: totalTokens,
      };
    }

    // 2. RUTA TRANSACCIONAL -> AGENTE 1 (Extractor de Reservas)
    if (gate.route === 'ROUTE_BOOKING') {
      const bookingExtraction = await runAgent1Booking(userText, config, history);
      totalTokens = sumTokens(totalTokens, bookingExtraction.tokenUsage);

      // Si es reserva pero faltan datos críticos -> POSTA AL AGENTE 2 CLOSER
      if (
        bookingExtraction.intent === 'BOOK_APPOINTMENT' &&
        bookingExtraction.missingFields.length > 0
      ) {
        const rescueCloser = await runAgent2Closer({
          userText,
          config,
          history,
          availableSlotsSummary,
          rescueMode: {
            partialEntities: bookingExtraction.entities,
            missingFields: bookingExtraction.missingFields,
          },
        });
        totalTokens = sumTokens(totalTokens, rescueCloser.tokenUsage);

        const enrichedEntities: ExtractedEntities = {
          ...bookingExtraction.entities,
          serviceId:
            bookingExtraction.entities.serviceId || rescueCloser.recommendedServiceId,
          resourceId:
            bookingExtraction.entities.resourceId || rescueCloser.recommendedResourceId,
        };

        return {
          intent: 'RECOMMENDATION',
          confidence: bookingExtraction.confidence,
          entities: enrichedEntities,
          advisoryReply: rescueCloser.replyText,
          missingFields: bookingExtraction.missingFields,
          engineUsed:
            rescueCloser.apiKeyAlias === 'LOCAL_ZERO_TOKEN'
              ? 'DETERMINISTIC_RULES'
              : 'GEMINI_2_5_FLASH',
          agentUsed: 'AGENTE_2_CLOSER',
          apiKeyAlias: rescueCloser.apiKeyAlias,
          tokenUsage: totalTokens,
        };
      }

      // Reserva completa o consulta/cancelación lista para bookingEngine
      return {
        intent: bookingExtraction.intent,
        confidence: bookingExtraction.confidence,
        entities: bookingExtraction.entities,
        engineUsed:
          bookingExtraction.apiKeyAlias === 'LOCAL_ZERO_TOKEN'
            ? 'DETERMINISTIC_RULES'
            : 'GEMINI_2_5_FLASH',
        agentUsed: 'AGENTE_1_RESERVAS',
        apiKeyAlias: bookingExtraction.apiKeyAlias,
        tokenUsage: totalTokens,
      };
    }

    // 3. RUTA CONSULTIVA -> AGENTE 2 (Asesor & Closer Comercial)
    const closer = await runAgent2Closer({
      userText,
      config,
      history,
      availableSlotsSummary,
    });
    totalTokens = sumTokens(totalTokens, closer.tokenUsage);

    return {
      intent: 'RECOMMENDATION',
      confidence: gate.confidence,
      entities: {
        serviceId: closer.recommendedServiceId,
        resourceId: closer.recommendedResourceId,
      },
      advisoryReply: closer.replyText,
      engineUsed:
        closer.apiKeyAlias === 'LOCAL_ZERO_TOKEN' ? 'DETERMINISTIC_RULES' : 'GEMINI_2_5_FLASH',
      agentUsed: 'AGENTE_2_CLOSER',
      apiKeyAlias: closer.apiKeyAlias,
      tokenUsage: totalTokens,
    };
  }

  // 4. AGENTE 3: Evaluación BANT Asíncrona en Segundo Plano (No bloquea WhatsApp)
  public triggerAsyncBant(params: {
    text: string;
    replyText: string;
    config: VerticalConfig;
    history: Array<{ sender: string; text: string }>;
    customerName: string;
    customerPhone: string;
    onComplete: (result: BantAsyncResult) => void;
  }): void {
    setImmediate(() => {
      void runAgent3BantAsync({
        userText: params.text,
        botReplyText: params.replyText,
        config: params.config,
        history: params.history,
        customerName: params.customerName,
        customerPhone: params.customerPhone,
      })
        .then((result) => params.onComplete(result))
        .catch((err) => console.error('[AGENTE 3 BANT ASYNC ERR]', err));
    });
  }
}