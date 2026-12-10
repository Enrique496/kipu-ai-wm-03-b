'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, Send, Sparkles } from 'lucide-react';
import { DashboardSnapshot } from '@/lib/types';
import { Badge, Button, Input, SurfaceCard } from '@/components/ui';

interface CopilotSummaryCardProps {
  snapshot: DashboardSnapshot;
  onOpenSimulator: () => void;
}

export function CopilotSummaryCard({
  snapshot,
  onOpenSimulator,
}: CopilotSummaryCardProps) {
  const router = useRouter();
  const [question, setQuestion] = useState('');
  const [customInsight, setCustomInsight] = useState<string | null>(null);

  const diagnostic = useMemo(() => {
    const msgs = snapshot.messages || [];
    const hotMsg = [...msgs]
      .reverse()
      .find((m) => m.leadTemperature === 'CALIENTE' || (m.leadScore ?? 0) >= 70);

    const handoffCount = snapshot.kpis.activeHandoffsCount;
    const confirmedCount = snapshot.kpis.confirmedBookings;

    if (handoffCount > 0) {
      return `Hay ${handoffCount} conversación(es) en Human Handoff esperando respuesta manual. La IA mantiene ${snapshot.kpis.aiAutomationRate}% de resolución autónoma en el resto del canal.`;
    }
    if (hotMsg) {
      return (
        hotMsg.handoffSummary ||
        `${hotMsg.customerName} alcanzó calificación CALIENTE (${hotMsg.leadScore ?? 85}/100). Conviene confirmar su atención prioritaria en Bandeja Live.`
      );
    }
    if (confirmedCount > 0) {
      return `Se han confirmado ${confirmedCount} reserva(s) por un valor de ${snapshot.config.currency} ${snapshot.kpis.estimatedRevenueSoles.toFixed(2)}. Ocupación actual en ${snapshot.kpis.occupancyRate}%.`;
    }
    return `Asistente operativo en ${snapshot.config.businessName}. Listo para calificar leads BANT y agendar automáticamente vía WhatsApp.`;
  }, [snapshot]);

  const handleAsk = (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;

    const freeSlots = Math.max(0, 100 - snapshot.kpis.occupancyRate);
    setCustomInsight(
      `Análisis rápido sobre "${q}": capacidad libre estimada del ${freeSlots}%, ${snapshot.kpis.confirmedBookings} cita(s) confirmada(s) y ${snapshot.kpis.activeHandoffsCount} derivación(es) activa(s).`
    );
    setQuestion('');
  };

  return (
    <SurfaceCard variant="hero" padding="md" className="flex flex-col justify-between h-full">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <Badge tone="darkMint" dot>
            <Sparkles className="h-3 w-3" /> COPILOTO KIPU AI
          </Badge>
          <span className="font-mono text-[10px] text-emerald-200/60">AGENTE-3 BANT</span>
        </div>

        <p className="text-xs text-[#EDF7F4] leading-relaxed">
          {customInsight || diagnostic}
        </p>

        {/* Píldoras de acción rápida */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => router.push('/inbox')}
            className="text-[11px] px-2.5 py-1 rounded-full bg-forest-800/90 hover:bg-forest-700 text-mint-300 border border-mint-400/25 transition-colors"
          >
            Revisar bandeja ({snapshot.conversations?.length || 0})
          </button>
          <button
            type="button"
            onClick={onOpenSimulator}
            className="text-[11px] px-2.5 py-1 rounded-full bg-forest-800/90 hover:bg-forest-700 text-emerald-100 border border-mint-400/20 transition-colors"
          >
            Simular cliente WA
          </button>
        </div>
      </div>

      <div className="space-y-2.5 pt-3 mt-3 border-t border-mint-400/15">
        <form onSubmit={handleAsk} className="flex items-center gap-1.5">
          <Input
            tone="dark"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Consultar resumen o disponibilidad..."
          />
          <Button type="submit" variant="mint" size="sm" aria-label="Consultar">
            <Send className="h-3.5 w-3.5" />
          </Button>
        </form>

        <Button
          variant="mint"
          size="sm"
          pill
          className="w-full"
          rightIcon={<ArrowUpRight className="h-3.5 w-3.5" />}
          onClick={() => router.push('/leads')}
        >
          Abrir Embudo BANT & CRM
        </Button>
      </div>
    </SurfaceCard>
  );
}