import { ApiKeyAlias, TokenUsageMetrics } from '../../types';

export type AgentRoleKey = 'ROUTER' | 'BOOKING' | 'CLOSER' | 'BANT';

export interface GeminiCallOptions {
  role: AgentRoleKey;
  systemInstruction: string;
  userPrompt: string;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
}

export interface GeminiCallResponse<T = Record<string, unknown>> {
  data: T | null;
  apiKeyAlias: ApiKeyAlias;
  tokenUsage: TokenUsageMetrics;
  latencyMs: number;
  error?: string;
}

function resolveApiKeyForRole(role: AgentRoleKey): {
  primaryKey?: string;
  primaryAlias: ApiKeyAlias;
  masterKey?: string;
} {
  const masterKey = process.env.GEMINI_API_KEY?.trim();

  const roleMap: Record<AgentRoleKey, { key?: string; alias: ApiKeyAlias }> = {
    ROUTER: {
      key: process.env.GEMINI_KEY_ROUTER?.trim(),
      alias: 'KEY_ROUTER',
    },
    BOOKING: {
      key: process.env.GEMINI_KEY_BOOKING?.trim(),
      alias: 'KEY_BOOKING',
    },
    CLOSER: {
      key: process.env.GEMINI_KEY_CLOSER?.trim(),
      alias: 'KEY_CLOSER',
    },
    BANT: {
      key: process.env.GEMINI_KEY_BANT?.trim(),
      alias: 'KEY_BANT',
    },
  };

  const selected = roleMap[role];
  if (selected.key) {
    return {
      primaryKey: selected.key,
      primaryAlias: selected.alias,
      masterKey: masterKey && masterKey !== selected.key ? masterKey : undefined,
    };
  }

  return {
    primaryKey: masterKey,
    primaryAlias: 'KEY_MASTER_FALLBACK',
    masterKey: undefined,
  };
}

async function executeGeminiHttpRequest(
  apiKey: string,
  options: GeminiCallOptions
): Promise<{
  ok: boolean;
  status: number;
  parsedJson?: unknown;
  tokenUsage: TokenUsageMetrics;
  errorText?: string;
}> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 8500);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: options.systemInstruction }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: options.userPrompt }],
          },
        ],
        generationConfig: {
          temperature: options.temperature ?? 0.1,
          maxOutputTokens: options.maxOutputTokens ?? 1500,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return {
        ok: false,
        status: response.status,
        tokenUsage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
        errorText: errText,
      };
    }

    const raw = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
        totalTokenCount?: number;
      };
    };

    const textOutput = raw.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = textOutput
      .replace(/^```json\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();

    const parsedJson = cleaned ? JSON.parse(cleaned) : null;
    const usage = raw.usageMetadata || {};

    return {
      ok: true,
      status: 200,
      parsedJson,
      tokenUsage: {
        promptTokens: Number(usage.promptTokenCount || 0),
        completionTokens: Number(usage.candidatesTokenCount || 0),
        totalTokens: Number(usage.totalTokenCount || 0),
      },
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      tokenUsage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
      errorText: err instanceof Error ? err.message : 'Network/Parse error',
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function callGeminiAgent<T = Record<string, unknown>>(
  options: GeminiCallOptions
): Promise<GeminiCallResponse<T>> {
  const start = Date.now();
  const { primaryKey, primaryAlias, masterKey } = resolveApiKeyForRole(options.role);

  if (!primaryKey) {
    return {
      data: null,
      apiKeyAlias: 'LOCAL_ZERO_TOKEN',
      tokenUsage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
      latencyMs: Date.now() - start,
      error: 'No hay GEMINI_API_KEY configurada en .env',
    };
  }

  // Intento 1: Clave especializada del agente
  const firstAttempt = await executeGeminiHttpRequest(primaryKey, options);
  if (firstAttempt.ok && firstAttempt.parsedJson) {
    return {
      data: firstAttempt.parsedJson as T,
      apiKeyAlias: primaryAlias,
      tokenUsage: firstAttempt.tokenUsage,
      latencyMs: Date.now() - start,
    };
  }

  console.warn(
    `[SWARM GEMINI ${options.role}] Fallo con ${primaryAlias} (HTTP ${firstAttempt.status}):`,
    firstAttempt.errorText?.slice(0, 160)
  );

  // Intento 2: Failover automático hacia la llave maestra si existe y es distinta
  if (masterKey) {
    const fallbackAttempt = await executeGeminiHttpRequest(masterKey, options);
    if (fallbackAttempt.ok && fallbackAttempt.parsedJson) {
      return {
        data: fallbackAttempt.parsedJson as T,
        apiKeyAlias: 'KEY_MASTER_FALLBACK',
        tokenUsage: fallbackAttempt.tokenUsage,
        latencyMs: Date.now() - start,
      };
    }
  }

  return {
    data: null,
    apiKeyAlias: primaryAlias,
    tokenUsage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
    latencyMs: Date.now() - start,
    error: firstAttempt.errorText || 'Fallo en inferencia Gemini',
  };
}