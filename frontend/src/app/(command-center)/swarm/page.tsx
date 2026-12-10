'use client';

import React, { useMemo, useState } from 'react';
import {
  Bot,
  Cpu,
  KeyRound,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useDashboard } from '@/context/DashboardContext';
import { Badge, SegmentedControl, SurfaceCard } from '@/components/ui';
import { ChatMessage } from '@/lib/types';

type AuditedMessage = ChatMessage & {
  agentUsed?: string;
  apiKeyAlias?: string;
  tokenUsage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
};

const SWARM_ROSTER = [
  {
    id: 'AGENTE_0_GATEKEEPER',
    title: 'Agente 0 · Gatekeeper & Router',
    role: 'Filtro ARCO (BAJA), detección de intención y enrutamiento de baja latencia.',
    keyAlias: 'GEMINI_KEY_ROUTER',
  },
  {
    id: 'AGENTE_1_RESERVAS',
    title: 'Agente 1 · Especialista Transaccional',
    role: 'Extracción de servicio, especialista, fecha/hora y bloqueo atómico BK-XXX.',
    keyAlias: 'GEMINI_KEY_BOOKING',
  },
  {
    id: 'AGENTE_2_CLOSER',
    title: 'Agente 2 · Asesor Consultivo & Closer',
    role: 'Objeciones, catálogo de precios en Soles (S/) y persuasión comercial.',
    keyAlias: 'GEMINI_KEY_CLOSER',
  },
  {
    id: 'AGENTE_3_BANT',
    title: 'Agente 3 · Analista BANT Asíncrono',
    role: 'Scoring 0–100 en segundo plano, temperatura térmica y resumen de handoff.',
    keyAlias: 'GEMINI_KEY_BANT',
  },
];

export default function SwarmAuditPage() {
  const { snapshot, loading } = useDashboard();
  const [engineFilter, setEngineFilter] = useState<string>('ALL');

  const botTraces = useMemo<AuditedMessage[]>(() => {
    if (!snapshot) return [];
    return (snapshot.messages || [])
      .filter((m) => m.sender === 'BOT')
      .reverse() as AuditedMessage[];
  }, [snapshot]);

  const filteredTraces = useMemo(() => {
    if (engineFilter === 'ALL') return botTraces;
    return botTraces.filter((t) => (t.engineUsed || 'GEMINI_2_5_FLASH') === engineFilter);
  }, [botTraces, engineFilter]);

  if (loading && !snapshot) {
    return (
      <SurfaceCard className="max-w-md mx-auto mt-16 text-center space-y-2">
        <Badge tone="forest" dot>
          CARGANDO ENJAMBRE
        </Badge>
        <p className="text-xs text-ink-600">Auditando micro-agentes cognitivos...</p>
      </SurfaceCard>
    );
  }

  if (!snapshot) return null;

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge tone="forest" dot>
              MULTI-AGENT SWARM ARCHITECTURE
            </Badge>
            <Badge tone="neutral" mono>
              {botTraces.length} inferencias
            </Badge>
          </div>
          <h1 className="text-xl font-bold text-ink-900 tracking-tight">
            Auditoría del Enjambre IA & Trazas NLU
          </h1>
          <p className="text-xs text-ink-600">
            Distribución de carga por micro-agente, llaves aisladas y motor de respaldo determinista.
          </p>
        </div>

        <SegmentedControl
          value={engineFilter}
          onChange={setEngineFilter}
          options={[
            { id: 'ALL', label: 'Todos', badge: botTraces.length },
            { id: 'GEMINI_2_5_FLASH', label: 'Gemini 2.5' },
            { id: 'DETERMINISTIC_RULES', label: 'Reglas' },
          ]}
        />
      </div>

      {/* Tarjetas de los 4 Micro-Agentes */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {SWARM_ROSTER.map((agent) => {
          const count = botTraces.filter((t) => t.agentUsed === agent.id).length;
          return (
            <SurfaceCard key={agent.id} variant="hero" padding="md" className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <Badge tone="darkMint" mono>
                  <Cpu className="h-3 w-3" /> {count} ejec.
                </Badge>
                <span className="font-mono text-[10px] text-emerald-200/55">
                  {agent.keyAlias}
                </span>
              </div>
              <h2 className="text-sm font-bold text-white">{agent.title}</h2>
              <p className="text-xs text-emerald-100/70 leading-relaxed">{agent.role}</p>
            </SurfaceCard>
          );
        })}
      </div>

      {/* Registro Cronológico de Decisiones NLU */}
      <SurfaceCard padding="md" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-ink-900 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-forest-800" />
            <span>Registro de Inferencias Recientes</span>
          </h2>
          <span className="text-[11px] text-ink-400">
            Actualización automática vía SSE
          </span>
        </div>

        {filteredTraces.length === 0 ? (
          <div className="py-10 text-center rounded-xl bg-mist/60 border border-dashed border-edge text-xs text-ink-400">
            Aún no hay respuestas registradas del bot en esta sesión.
          </div>
        ) : (
          <div className="divide-y divide-edge">
            {filteredTraces.slice(0, 15).map((trace) => (
              <div
                key={trace.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold text-ink-900">
                      {trace.customerName}
                    </span>
                    <Badge tone="forest" mono>
                      <Bot className="h-3 w-3" />{' '}
                      {trace.agentUsed || 'ORQUESTADOR_CENTRAL'}
                    </Badge>
                    {trace.intent && (
                      <Badge tone="neutral" mono>
                        <Sparkles className="h-2.5 w-2.5" /> {trace.intent}
                      </Badge>
                    )}
                    {trace.apiKeyAlias && (
                      <Badge tone="mint" mono>
                        <KeyRound className="h-2.5 w-2.5" /> {trace.apiKeyAlias}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-ink-600 line-clamp-1">{trace.text}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0 font-mono text-[11px] text-ink-400">
                  {trace.confidence !== undefined && (
                    <span className="text-forest-800 font-semibold">
                      {Math.round(trace.confidence * 100)}% conf
                    </span>
                  )}
                  <span>
                    {new Date(trace.timestamp).toLocaleTimeString('es-PE', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </SurfaceCard>
    </div>
  );
}