'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, CalendarRange, Send, Sparkles, Zap } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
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
  const { isSuperAdmin } = useAuth();
  const [question, setQuestion] = useState('');
  const [customInsight, setCustomInsight] = useState<string | null>(null);

  const isBarberClientView =
    !isSuperAdmin && snapshot.activeVertical === 'barberia';

  const diagnostic = useMemo(() => {
    const msgs = snapshot.messages || [];
    const hotMsg = [...msgs]
      .reverse()
      .find((m) => m.leadTemperature === 'CALIENTE' || (m.leadScore ?? 0) >= 70);

    const handoffCount = snapshot.kpis.activeHandoffsCount;
    const confirmedCount = snapshot.kpis.confirmedBookings;

    if (handoffCount > 0) {
      return `Hay ${handoffCount} conversación(es) esperando respuesta humana. El asistente sigue respondiendo el resto del canal automáticamente.`;
    }
    if (hotMsg) {
      return (
        hotMsg.handoffSummary ||
        `${hotMsg.customerName} muestra alta intención de reserva (${hotMsg.leadScore ?? 85}/100). Conviene revisar su chat en Bandeja Live.`
      );
    }
    if (confirmedCount > 0) {
      return `Hoy van ${confirmedCount} cita(s) confirmada(s) por ${snapshot.config.currency} ${snapshot.kpis.estimatedRevenueSoles.toFixed(2)}. Ocupación actual del ${snapshot.kpis.occupancyRate}%.`;
    }
    return `Asistente activo en ${snapshot.config.businessName}. Listo para responder consultas de precios, disponibilidad y agendar por WhatsApp.`;
  }, [snapshot]);

  const handleAsk = (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;

    const lower = q.toLowerCase();
    const freePct = Math.max(0, 100 - snapshot.kpis.occupancyRate);

    if (lower.includes('hueco') || lower.includes('disponib') || lower.includes('libre')) {
      setCustomInsight(
        `Disponibilidad hoy: queda aprox. ${freePct}% de agenda libre con ${snapshot.kpis.confirmedBookings} cita(s) tomada(s). Revisa "Agenda & Cupos" para asignar bloques presenciales.`
      );
    } else if (lower.includes('caja') || lower.includes('ingreso') || lower.includes('venta')) {
      setCustomInsight(
        `Ingresos agendados hoy: ${snapshot.config.currency} ${snapshot.kpis.estimatedRevenueSoles.toFixed(2)} en ${snapshot.kpis.confirmedBookings} reserva(s) confirmada(s).`
      );
    } else {
      setCustomInsight(
        `Resumen sobre "${q}": ${freePct}% de capacidad libre, ${snapshot.kpis.confirmedBookings} cita(s) confirmada(s) y ${snapshot.kpis.activeHandoffsCount} conversación(es) esperando humano.`
      );
    }
    setQuestion('');
  };

  return (
    <SurfaceCard
      variant="default"
      padding="md"
      accent={snapshot.kpis.activeHandoffsCount > 0 ? 'amber' : 'mint'}
      className="flex flex-col justify-between h-full"
    >
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-forest-950 text-mint-400 text-[10px] font-mono font-semibold tracking-wide">
            <Sparkles className="h-3 w-3" />
            {isBarberClientView ? 'COPILOTO DEL DÍA' : 'COPILOTO KIPU AI'}
          </span>
          <span className="font-mono text-[10px] text-ink-400">
            {isSuperAdmin ? 'AGENTE-3 BANT' : 'EN VIVO'}
          </span>
        </div>

        <div className="p-3 rounded-xl bg-mist/75 border border-edge">
          <p className="text-xs text-ink-900 leading-relaxed">
            {customInsight || diagnostic}
          </p>
        </div>

        {/* Píldoras de acción rápida */}
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          <button
            type="button"
            onClick={() => router.push('/inbox')}
            className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-mist hover:bg-edge/80 text-forest-800 border border-edge transition-colors"
          >
            Revisar bandeja ({snapshot.conversations?.length || 0})
          </button>

          {isSuperAdmin ? (
            <button
              type="button"
              onClick={onOpenSimulator}
              className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-forest-950 hover:bg-forest-active text-mint-400 border border-forest-border inline-flex items-center gap-1 transition-colors"
            >
              <Zap className="h-3 w-3" />
              Simular cliente WA
            </button>
          ) : (
            <button
              type="button"
              onClick={() => router.push('/schedule')}
              className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-mist hover:bg-edge/80 text-ink-900 border border-edge inline-flex items-center gap-1 transition-colors"
            >
              <CalendarRange className="h-3 w-3 text-forest-800" />
              Ver sillones hoy
            </button>
          )}
        </div>
      </div>

      <div className="space-y-2 pt-3 mt-3 border-t border-edge">
        <form onSubmit={handleAsk} className="flex items-center gap-1.5">
          <Input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Pregunta por huecos, caja o citas..."
          />
          <Button
            type="submit"
            variant="primary"
            size="sm"
            aria-label="Consultar copiloto"
          >
            <Send className="h-3.5 w-3.5 text-mint-400" />
          </Button>
        </form>

        <Button
          variant="primary"
          size="sm"
          pill
          className="w-full"
          rightIcon={<ArrowUpRight className="h-3.5 w-3.5 text-mint-400" />}
          onClick={() => router.push('/leads')}
        >
          {isBarberClientView ? 'Ver Clientes por Cerrar' : 'Abrir Embudo BANT & CRM'}
        </Button>
      </div>
    </SurfaceCard>
  );
}