'use client';

import React from 'react';
import { CalendarCheck2, Coins, Gauge, UserCheck } from 'lucide-react';

interface KpiGridProps {
  currency: string;
  kpis: {
    confirmedBookings: number;
    estimatedRevenueSoles: number;
    occupancyRate: number;
    activeHandoffsCount: number;
    aiAutomationRate: number;
  };
}

export default function KpiGrid({ currency, kpis }: KpiGridProps) {
  const cards = [
    {
      title: 'Reservas Confirmadas Hoy',
      value: `${kpis.confirmedBookings}`,
      subtitle: 'Sincronizadas vía WhatsApp & Grilla',
      icon: CalendarCheck2,
      accent: 'from-sky-500/25 to-cyan-500/5 border-sky-400/30 text-sky-300',
    },
    {
      title: 'Ingresos Agendados (Soles)',
      value: `${currency} ${kpis.estimatedRevenueSoles.toFixed(2)}`,
      subtitle: 'Facturación proyectada del día',
      icon: Coins,
      accent: 'from-teal-500/25 to-emerald-500/5 border-teal-400/30 text-teal-300',
    },
    {
      title: 'Ocupación Operativa',
      value: `${kpis.occupancyRate}%`,
      subtitle: 'Capacidad instalada en uso',
      icon: Gauge,
      accent: 'from-indigo-500/25 to-sky-500/5 border-indigo-400/30 text-indigo-300',
    },
    {
      title: 'Resolución IA vs Handoff',
      value: `${kpis.aiAutomationRate}% IA`,
      subtitle: `${kpis.activeHandoffsCount} chat(s) en intervención humana`,
      icon: UserCheck,
      accent:
        kpis.activeHandoffsCount > 0
          ? 'from-amber-500/25 to-orange-500/5 border-amber-400/40 text-amber-300'
          : 'from-emerald-500/25 to-teal-500/5 border-emerald-400/30 text-emerald-300',
    },
  ];

  return (
    <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.title}
            className="glass-panel rounded-2xl p-3.5 flex items-center justify-between gap-3 transition-transform hover:-translate-y-0.5"
          >
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-400 truncate">{card.title}</p>
              <p className="text-xl font-bold font-mono tabular-nums text-slate-100 mt-1">
                {card.value}
              </p>
              <p className="text-[11px] text-slate-400 truncate mt-0.5">{card.subtitle}</p>
            </div>
            <div
              className={`h-11 w-11 shrink-0 rounded-2xl bg-gradient-to-br border flex items-center justify-center ${card.accent}`}
            >
              <Icon className="h-5 w-5" />
            </div>
          </div>
        );
      })}
    </section>
  );
}