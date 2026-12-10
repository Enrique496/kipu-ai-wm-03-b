'use client';

import React from 'react';
import {
  BrainCircuit,
  CalendarCheck2,
  FileText,
  Flame,
  KeyRound,
  Loader2,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { AgentId, ChatMessage } from '@/lib/types';

interface AgentTelemetryBadgeProps {
  message: ChatMessage;
}

const AGENT_STYLES: Record<
  AgentId,
  { label: string; badgeClass: string; Icon: React.ElementType }
> = {
  AGENTE_0_GATEKEEPER: {
    label: 'AGENTE-0 ROUTER',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    Icon: Zap,
  },
  AGENTE_1_RESERVAS: {
    label: 'AGENTE-1 RESERVAS',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    Icon: CalendarCheck2,
  },
  AGENTE_2_CLOSER: {
    label: 'AGENTE-2 CLOSER',
    badgeClass: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    Icon: Sparkles,
  },
  AGENTE_3_BANT_ASYNC: {
    label: 'AGENTE-3 BANT',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    Icon: BrainCircuit,
  },
  FALLBACK_REGLAS: {
    label: 'REGLAS LOCALES',
    badgeClass: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
    Icon: ShieldCheck,
  },
};

export function AgentTelemetryBadge({ message }: AgentTelemetryBadgeProps) {
  if (message.sender === 'HUMAN_AGENT') return null;

  const agentKey: AgentId =
    message.agentUsed ||
    (message.engineUsed === 'DETERMINISTIC_RULES' ? 'FALLBACK_REGLAS' : 'AGENTE_2_CLOSER');

  const agentMeta = AGENT_STYLES[agentKey] || AGENT_STYLES.FALLBACK_REGLAS;
  const AgentIcon = agentMeta.Icon;

  const totalTokens = message.tokenUsage?.totalTokens ?? 0;
  const isZeroToken = message.apiKeyAlias === 'LOCAL_ZERO_TOKEN' || totalTokens === 0;

  const tempStyle =
    message.leadTemperature === 'CALIENTE'
      ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
      : message.leadTemperature === 'TIBIO'
      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
      : 'bg-sky-500/15 text-sky-300 border-sky-500/30';

  return (
    <div className="mt-2 flex flex-col gap-1.5">
      {/* Fila de Badges: Micro-Agente + API Key + Tokens + BANT */}
      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
        {message.sender === 'BOT' && (
          <>
            <span
              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-semibold ${agentMeta.badgeClass}`}
            >
              <AgentIcon className="h-3 w-3" />
              {agentMeta.label}
            </span>

            {message.apiKeyAlias && (
              <span className="inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-slate-900/70 px-1.5 py-0.5 text-slate-300">
                <KeyRound className="h-2.5 w-2.5 text-sky-400" />
                {isZeroToken ? '0 TOKENS' : `${message.apiKeyAlias} · ${totalTokens} tok`}
              </span>
            )}
          </>
        )}

        {/* Estado del Agente 3 BANT (Asíncrono en 2do plano) */}
        {typeof message.leadScore === 'number' && message.leadTemperature ? (
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-semibold ${tempStyle}`}
          >
            <Flame className="h-3 w-3" />
            {message.leadTemperature} {message.leadScore}/100
            {message.bantEvaluatedBy === 'AGENTE_3_BANT_ASYNC' && (
              <span className="opacity-75">· AG-3</span>
            )}
          </span>
        ) : (
          message.sender === 'BOT' && (
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/25 bg-amber-500/10 px-1.5 py-0.5 text-amber-300/90">
              <Loader2 className="h-2.5 w-2.5 animate-spin" />
              Calculando BANT (Agente 3)...
            </span>
          )
        )}
      </div>

      {/* Resumen Ejecutivo de 2 líneas generado por Agente 3 para Handoff / Leads Calientes */}
      {message.sender === 'BOT' &&
        message.handoffSummary &&
        (message.leadScore ?? 0) >= 75 && (
          <div className="flex items-start gap-1.5 rounded-lg border border-amber-500/25 bg-amber-950/25 px-2.5 py-1.5 text-[11px] leading-snug text-amber-100/90">
            <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>
              <strong className="font-semibold text-amber-300">Resumen Copiloto (Agente 3):</strong>{' '}
              {message.handoffSummary}
            </span>
          </div>
        )}
    </div>
  );
}