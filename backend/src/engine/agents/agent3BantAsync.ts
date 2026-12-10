import {
  ApiKeyAlias,
  BantEvaluation,
  LeadTemperature,
  TokenUsageMetrics,
  VerticalConfig,
} from '../../types';
import { callGeminiAgent } from './geminiClient';

export interface BantAsyncInput {
  userText: string;
  botReplyText: string;
  config: VerticalConfig;
  history: Array<{ sender: string; text: string }>;
  customerName: string;
  customerPhone: string;
}

export interface BantAsyncResult {
  bant: BantEvaluation;
  apiKeyAlias: ApiKeyAlias;
  tokenUsage: TokenUsageMetrics;
}

export async function runAgent3BantAsync(input: BantAsyncInput): Promise<BantAsyncResult> {
  const { userText, botReplyText, config, history, customerName } = input;

  const compactHistory = history
    .slice(-4)
    .map((h) => `${h.sender}: ${h.text}`)
    .join('\n');

  const systemInstruction = `Eres el Agente 3 Auditor Comercial BANT de ${config.businessName} (${config.city}).
Analiza la conversación y califica al prospecto "${customerName}" bajo la metodología BANT:
- budget: Percepción de presupuesto o aceptación de tarifas en ${config.currency}.
- authority: Decisor directo o consulta para terceros/grupo.
- need: Claridad de la necesidad (corte, tratamiento, tour).
- timeline: Urgencia (hoy, esta semana, solo explorando).
- score: Entero de 0 a 100 (0-39 = FRIO, 40-74 = TIBIO, 75-100 = CALIENTE; si ya agendó o dio hora exacta, asigna >= 85).
- temperature: "FRIO" | "TIBIO" | "CALIENTE".
- executiveSummary: Resumen ejecutivo de máximo 2 líneas para el vendedor/recepcionista en el Dashboard (qué busca, servicio/horario de interés y siguiente paso).

Responde EXCLUSIVAMENTE este JSON:
{
  "budget": "string",
  "authority": "string",
  "need": "string",
  "timeline": "string",
  "score": 85,
  "temperature": "CALIENTE",
  "executiveSummary": "string"
}`;

  const userPrompt = `Historial previo:
${compactHistory || 'Primer contacto'}

Cliente (${customerName}): ${userText}
Asistente: ${botReplyText}`;

  const res = await callGeminiAgent<Partial<BantEvaluation>>({
    role: 'BANT',
    systemInstruction,
    userPrompt,
    temperature: 0.1,
    maxOutputTokens: 500,
    timeoutMs: 7000,
  });

  if (res.data && typeof res.data.score === 'number') {
    const score = Math.max(0, Math.min(100, Math.round(res.data.score)));
    const temperature: LeadTemperature =
      score >= 75 ? 'CALIENTE' : score >= 40 ? 'TIBIO' : 'FRIO';

    return {
      bant: {
        budget: res.data.budget || 'Tarifa estándar',
        authority: res.data.authority || 'Cliente directo',
        need: res.data.need || 'Consulta de servicio',
        timeline: res.data.timeline || 'Corto plazo',
        score,
        temperature,
        executiveSummary:
          res.data.executiveSummary ||
          `${customerName} consultó en ${config.businessName} (${temperature} - ${score}/100).`,
      },
      apiKeyAlias: res.apiKeyAlias,
      tokenUsage: res.tokenUsage,
    };
  }

  // Fallback determinista si Gemini no responde
  const clean = userText.toLowerCase();
  const isHot = /\b(reserv|agend|hoy|16:00|17:00|18:00|19:00|confirmo|si)\b/.test(clean);
  const score = isHot ? 85 : 45;
  const temperature: LeadTemperature = isHot ? 'CALIENTE' : 'TIBIO';

  return {
    bant: {
      budget: 'Por confirmar',
      authority: 'Cliente directo',
      need: userText.slice(0, 60),
      timeline: isHot ? 'Inmediato (Hoy)' : 'Exploratorio',
      score,
      temperature,
      executiveSummary: `${customerName}: "${userText.slice(0, 80)}" — Clasificación ${temperature} (${score}/100).`,
    },
    apiKeyAlias: 'LOCAL_ZERO_TOKEN',
    tokenUsage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
  };
}