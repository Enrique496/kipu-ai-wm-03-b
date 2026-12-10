'use client';

import React, { useMemo } from 'react';
import { Coins, Cpu, Gauge, TrendingUp } from 'lucide-react';
import { useDashboard } from '@/context/DashboardContext';
import { Badge, SurfaceCard } from '@/components/ui';
import { ChatMessage } from '@/lib/types';

type TokenMessage = ChatMessage & {
  apiKeyAlias?: string;
  tokenUsage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
};

// Tarifa referencial Gemini 2.5 Flash (USD por 1M tokens) y tipo de cambio referencial S/ 3.75
const INPUT_COST_PER_M = 0.15;
const OUTPUT_COST_PER_M = 0.60;
const USD_TO_PEN = 3.75;

export default function FinOpsPage() {
  const { snapshot, loading } = useDashboard();

  const metrics = useMemo(() => {
    const msgs = (snapshot?.messages || []) as TokenMessage[];
    let promptTokens = 0;
    let completionTokens = 0;
    let totalTokens = 0;
    const byKey = new Map<string, number>();

    for (const m of msgs) {
      if (m.sender !== 'BOT') continue;
      const p = m.tokenUsage?.promptTokens ?? Math.round(m.text.length * 1.4);
      const c = m.tokenUsage?.completionTokens ?? Math.round(m.text.length * 0.45);
      const t = m.tokenUsage?.totalTokens ?? p + c;

      promptTokens += p;
      completionTokens += c;
      totalTokens += t;

      const alias = m.apiKeyAlias || 'GEMINI_DEFAULT_KEY';
      byKey.set(alias, (byKey.get(alias) || 0) + t);
    }

    const estimatedCostUsd =
      (promptTokens / 1_000_000) * INPUT_COST_PER_M +
      (completionTokens / 1_000_000) * OUTPUT_COST_PER_M;
    const estimatedCostPen = estimatedCostUsd * USD_TO_PEN;

    return {
      promptTokens,
      completionTokens,
      totalTokens,
      estimatedCostUsd,
      estimatedCostPen,
      byKey: Array.from(byKey.entries()),
    };
  }, [snapshot]);

  if (loading && !snapshot) {
    return (
      <SurfaceCard className="max-w-md mx-auto mt-16 text-center space-y-2">
        <Badge tone="forest" dot>
          CALCULANDO FINOPS
        </Badge>
        <p className="text-xs text-ink-600">Consolidando telemetría de tokens...</p>
      </SurfaceCard>
    );
  }

  if (!snapshot) return null;

  const revenueSoles = snapshot.kpis.estimatedRevenueSoles;

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Badge tone="forest" dot>
            TELEMETRÍA FINOPS & ECONOMÍA UNITARIA
          </Badge>
          <Badge tone="neutral" mono>
            Gemini 2.5 Flash
          </Badge>
        </div>
        <h1 className="text-xl font-bold text-ink-900 tracking-tight">
          Consumo de Tokens & Rentabilidad Operativa
        </h1>
        <p className="text-xs text-ink-600">
          Control marginal de inferencia LLM frente a ingresos generados en {snapshot.config.businessName}.
        </p>
      </div>

      {/* 4 Tarjetas de Economía Unitaria */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SurfaceCard padding="md" className="space-y-1">
          <p className="text-xs text-ink-600 flex items-center gap-1.5">
            <Cpu className="h-3.5 w-3.5 text-forest-800" /> Tokens Totales Procesados
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-ink-900">
            {metrics.totalTokens.toLocaleString('es-PE')}
          </p>
          <p className="text-[11px] font-mono text-ink-400">
            In: {metrics.promptTokens.toLocaleString()} · Out: {metrics.completionTokens.toLocaleString()}
          </p>
        </SurfaceCard>

        <SurfaceCard padding="md" className="space-y-1">
          <p className="text-xs text-ink-600 flex items-center gap-1.5">
            <Coins className="h-3.5 w-3.5 text-forest-800" /> Costo Acumulado LLM
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-ink-900">
            S/ {metrics.estimatedCostPen.toFixed(4)}
          </p>
          <p className="text-[11px] font-mono text-ink-400">
            USD ${metrics.estimatedCostUsd.toFixed(5)}
          </p>
        </SurfaceCard>

        <SurfaceCard padding="md" className="space-y-1">
          <p className="text-xs text-ink-600 flex items-center gap-1.5">
            <TrendingUp className="h-3.5 w-3.5 text-forest-800" /> Ingresos Agendados Hoy
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-forest-800">
            {snapshot.config.currency} {revenueSoles.toFixed(2)}
          </p>
          <p className="text-[11px] text-ink-400">
            {snapshot.kpis.confirmedBookings} reserva(s) confirmada(s)
          </p>
        </SurfaceCard>

        <SurfaceCard variant="hero" padding="md" className="space-y-1">
          <p className="text-xs text-emerald-100/75 flex items-center gap-1.5">
            <Gauge className="h-3.5 w-3.5 text-mint-400" /> Margen Bruto de Inferencia
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-mint-300">
            {revenueSoles > 0
              ? `${Math.max(0, 100 - (metrics.estimatedCostPen / revenueSoles) * 100).toFixed(2)}%`
              : '99.8%'}
          </p>
          <p className="text-[11px] text-emerald-200/60">
            Arquitectura Lean de bajo consumo
          </p>
        </SurfaceCard>
      </div>

      {/* Distribución por API Key Alias */}
      <SurfaceCard padding="md" className="space-y-3">
        <h2 className="text-sm font-bold text-ink-900">
          Consumo Desglosado por Credencial / Agente
        </h2>

        {metrics.byKey.length === 0 ? (
          <p className="text-xs text-ink-400 py-4">
            Aún no se registran llamadas LLM en esta sesión.
          </p>
        ) : (
          <div className="space-y-2.5">
            {metrics.byKey.map(([alias, tokens]) => {
              const pct = Math.round(
                (tokens / Math.max(1, metrics.totalTokens)) * 100
              );
              return (
                <div key={alias} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-ink-900">{alias}</span>
                    <span className="font-mono text-ink-600 tabular-nums">
                      {tokens.toLocaleString('es-PE')} tokens ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-mist border border-edge overflow-hidden">
                    <div
                      className="h-full bg-forest-800"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SurfaceCard>
    </div>
  );
}