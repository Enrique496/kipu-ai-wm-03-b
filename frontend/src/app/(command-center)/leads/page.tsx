'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  CalendarCheck2,
  Flame,
  Search,
  ShieldAlert,
  Snowflake,
  ThermometerSun,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useDashboard } from '@/context/DashboardContext';
import {
  Badge,
  Button,
  Input,
  SegmentedControl,
  SurfaceCard,
} from '@/components/ui';
import { BantEvaluation, ChatMessage, LeadTemperature } from '@/lib/types';
import { cn } from '@/lib/cn';

type SafeBant = BantEvaluation & {
  budget?: number | string | boolean;
  authority?: number | string | boolean;
  need?: number | string | boolean;
  timeline?: number | string | boolean;
};

interface LeadRecord {
  customerPhone: string;
  customerName: string;
  score: number;
  temperature: LeadTemperature;
  bant?: SafeBant;
  summary: string;
  lastInteraction: string;
  hasConfirmedBooking: boolean;
  bookingCode?: string;
  bookingAmount?: number;
  handoffActive: boolean;
}

type ExtendedChatMessage = ChatMessage & {
  handoffSummary?: string;
};

type LeadFilter = 'ALL' | 'BOOKED' | 'CALIENTE' | 'TIBIO' | 'FRIO';

function formatBantValue(val: number | string | boolean | undefined): string {
  if (val === undefined || val === null || val === '') return 'Por confirmar';
  if (typeof val === 'boolean') return val ? 'Sí' : 'No';
  return String(val).trim();
}

export default function LeadsCrmPage() {
  const { isSuperAdmin } = useAuth();
  const { snapshot, loading, setCustomerHandoff } = useDashboard();
  const [tempFilter, setTempFilter] = useState<LeadFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const leads = useMemo<LeadRecord[]>(() => {
    if (!snapshot) return [];

    const verticalMsgs = (snapshot.messages || []).filter(
      (m) => m.verticalId === snapshot.activeVertical
    ) as ExtendedChatMessage[];

    const verticalBookings = (snapshot.bookings || []).filter(
      (b) => b.verticalId === snapshot.activeVertical && b.status === 'CONFIRMED'
    );

    const bookingByPhone = new Map(
      verticalBookings.map((b) => [b.customerPhone, b])
    );

    const handoffPhones = new Set(
      (snapshot.conversations || [])
        .filter((c) => c.handoffActive)
        .map((c) => c.customerPhone)
    );

    const map = new Map<string, LeadRecord>();

    for (const msg of verticalMsgs) {
      const existing = map.get(msg.customerPhone);
      const booking = bookingByPhone.get(msg.customerPhone);
      const score = msg.leadScore ?? existing?.score ?? (booking ? 90 : 45);
      const temperature: LeadTemperature =
        msg.leadTemperature ??
        existing?.temperature ??
        (score >= 70 ? 'CALIENTE' : score >= 40 ? 'TIBIO' : 'FRIO');

      map.set(msg.customerPhone, {
        customerPhone: msg.customerPhone,
        customerName:
          msg.sender === 'CUSTOMER' && msg.customerName
            ? msg.customerName
            : existing?.customerName || msg.customerName || 'Prospecto WhatsApp',
        score,
        temperature,
        bant: (msg.bant as SafeBant | undefined) ?? existing?.bant,
        summary:
          msg.handoffSummary ||
          msg.bant?.reason ||
          existing?.summary ||
          msg.text,
        lastInteraction: msg.timestamp,
        hasConfirmedBooking: Boolean(booking),
        bookingCode: booking?.id,
        bookingAmount: booking?.price,
        handoffActive: handoffPhones.has(msg.customerPhone),
      });
    }

    // Prioriza leads calientes aún sin agendar arriba, luego agendados y resto por score
    return Array.from(map.values()).sort((a, b) => {
      const aPendingHot = !a.hasConfirmedBooking && a.temperature === 'CALIENTE' ? 1 : 0;
      const bPendingHot = !b.hasConfirmedBooking && b.temperature === 'CALIENTE' ? 1 : 0;
      if (aPendingHot !== bPendingHot) return bPendingHot - aPendingHot;
      return b.score - a.score;
    });
  }, [snapshot]);

  const filteredLeads = useMemo(() => {
    return leads.filter((lead) => {
      if (tempFilter === 'BOOKED' && !lead.hasConfirmedBooking) return false;
      if (
        tempFilter === 'CALIENTE' &&
        (lead.hasConfirmedBooking || lead.temperature !== 'CALIENTE')
      ) {
        return false;
      }
      if (
        (tempFilter === 'TIBIO' || tempFilter === 'FRIO') &&
        (lead.hasConfirmedBooking || lead.temperature !== tempFilter)
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          lead.customerName.toLowerCase().includes(q) ||
          lead.customerPhone.includes(q) ||
          lead.summary.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [leads, tempFilter, searchQuery]);

  if (loading && !snapshot) {
    return (
      <SurfaceCard className="max-w-md mx-auto mt-16 text-center space-y-2">
        <Badge tone="forest" dot>
          CARGANDO CLIENTES
        </Badge>
        <p className="text-xs text-ink-600">Sincronizando prospectos...</p>
      </SurfaceCard>
    );
  }

  if (!snapshot) return null;

  const isBarberVertical = snapshot.activeVertical === 'barberia';
  const bookedCount = leads.filter((l) => l.hasConfirmedBooking).length;
  const pendingHotCount = leads.filter(
    (l) => !l.hasConfirmedBooking && l.temperature === 'CALIENTE'
  ).length;
  const warmCount = leads.filter(
    (l) => !l.hasConfirmedBooking && l.temperature === 'TIBIO'
  ).length;
  const coldCount = leads.filter(
    (l) => !l.hasConfirmedBooking && l.temperature === 'FRIO'
  ).length;

  return (
    <div className="space-y-4">
      {/* Cabecera */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge tone="forest" dot>
              {isBarberVertical && !isSuperAdmin
                ? 'SEGUIMIENTO WHATSAPP'
                : 'LEAD SCORING BANT (0–100)'}
            </Badge>
            <Badge tone="neutral" mono>
              {leads.length} {isBarberVertical ? 'clientes' : 'prospectos'}
            </Badge>
          </div>
          <h1 className="text-xl font-bold text-ink-900 tracking-tight">
            {isBarberVertical && !isSuperAdmin
              ? 'Clientes & Oportunidades por Cerrar'
              : 'Embudo Comercial & Sincronización CRM'}
          </h1>
          <p className="text-xs text-ink-600">
            {snapshot.config.businessName} ·{' '}
            {isBarberVertical
              ? 'Separa automáticamente quién ya reservó de quién sigue consultando horarios.'
              : 'Clasificación automática por Presupuesto, Autoridad, Necesidad y Tiempo.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            value={tempFilter}
            onChange={setTempFilter}
            options={[
              { id: 'ALL', label: 'Todos', badge: leads.length },
              { id: 'CALIENTE', label: 'Por cerrar', badge: pendingHotCount },
              { id: 'BOOKED', label: 'Agendados', badge: bookedCount },
              { id: 'TIBIO', label: 'Tibios', badge: warmCount },
              { id: 'FRIO', label: 'Fríos', badge: coldCount },
            ]}
          />
        </div>
      </div>

      {/* Buscador */}
      <SurfaceCard padding="sm">
        <Input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Filtrar por nombre, teléfono (+51...) o servicio consultado..."
          leftAddon={<Search className="h-3.5 w-3.5" />}
        />
      </SurfaceCard>

      {/* Grilla de Tarjetas Lead */}
      {filteredLeads.length === 0 ? (
        <SurfaceCard className="py-12 text-center space-y-2">
          <p className="text-sm font-semibold text-ink-900">
            No hay clientes en esta categoría todavía
          </p>
          <p className="text-xs text-ink-400">
            {isSuperAdmin
              ? 'Inicia una conversación desde el Simulador Demo (Ctrl+K) o WhatsApp para calificar prospectos automáticamente.'
              : 'Cuando un cliente escriba a tu WhatsApp, aparecerá aquí clasificado automáticamente.'}
          </p>
        </SurfaceCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredLeads.map((lead) => {
            const isPendingHot =
              !lead.hasConfirmedBooking && lead.temperature === 'CALIENTE';

            const bantItems = lead.bant
              ? [
                  {
                    key: 'budget',
                    label: isBarberVertical ? 'Presupuesto' : 'B · Presupuesto',
                    val: formatBantValue(lead.bant.budget),
                  },
                  {
                    key: 'timeline',
                    label: isBarberVertical ? 'Horario' : 'T · Tiempo',
                    val: formatBantValue(lead.bant.timeline),
                  },
                  {
                    key: 'need',
                    label: isBarberVertical ? 'Servicio / Consulta' : 'N · Necesidad',
                    val: formatBantValue(lead.bant.need),
                  },
                  {
                    key: 'authority',
                    label: isBarberVertical ? 'Cliente' : 'A · Autoridad',
                    val: formatBantValue(lead.bant.authority),
                  },
                ]
              : [];

            return (
              <SurfaceCard
                key={lead.customerPhone}
                padding="md"
                accent={
                  lead.hasConfirmedBooking
                    ? 'mint'
                    : lead.handoffActive
                    ? 'amber'
                    : isPendingHot
                    ? 'rose'
                    : 'none'
                }
                className="flex flex-col justify-between space-y-3.5"
              >
                <div className="space-y-3">
                  {/* Identidad + Estado Real (Agendado vs Caliente por cerrar) */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-sm font-bold text-ink-900 truncate">
                        {lead.customerName}
                      </h2>
                      <p className="font-mono text-[11px] text-ink-400">
                        +{lead.customerPhone}
                      </p>
                    </div>

                    {lead.hasConfirmedBooking ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-forest-950 text-mint-400 font-mono text-[11px] font-bold whitespace-nowrap shrink-0">
                        <CalendarCheck2 className="h-3 w-3" /> Agendado · {lead.score}
                      </span>
                    ) : lead.temperature === 'CALIENTE' ? (
                      <Badge tone="hot" mono>
                        <Flame className="h-3 w-3" /> {lead.score}/100
                      </Badge>
                    ) : lead.temperature === 'FRIO' ? (
                      <Badge tone="cold" mono>
                        <Snowflake className="h-3 w-3" /> {lead.score}/100
                      </Badge>
                    ) : (
                      <Badge tone="warning" mono>
                        <ThermometerSun className="h-3 w-3" /> {lead.score}/100
                      </Badge>
                    )}
                  </div>

                  {/* Barra de Score */}
                  <div className="w-full h-2 rounded-full bg-mist border border-edge overflow-hidden">
                    <div
                      className={cn(
                        'h-full transition-all duration-300',
                        lead.hasConfirmedBooking
                          ? 'bg-mint-500'
                          : isPendingHot
                          ? 'bg-[#E11D48]'
                          : 'bg-forest-800'
                      )}
                      style={{ width: `${Math.min(100, lead.score)}%` }}
                    />
                  </div>

                  {/* Desglose 2x2 sin desbordes ni palabras cortadas */}
                  {bantItems.length > 0 && (
                    <div className="grid grid-cols-2 gap-2">
                      {bantItems.map((item) => (
                        <div
                          key={item.key}
                          title={item.val}
                          className="p-2 rounded-xl bg-mist/75 border border-edge min-w-0"
                        >
                          <span className="font-mono text-[9px] uppercase tracking-wider text-ink-400 block">
                            {item.label}
                          </span>
                          <p className="text-[11px] font-semibold text-ink-900 mt-0.5 leading-snug line-clamp-2 break-words">
                            {item.val}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Resumen ejecutivo */}
                  <p className="text-xs text-ink-600 line-clamp-2 leading-relaxed">
                    {lead.summary}
                  </p>
                </div>

                {/* Pie: Cita / Estado + Acciones */}
                <div className="pt-3 border-t border-edge flex flex-wrap items-center justify-between gap-2">
                  {lead.hasConfirmedBooking ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-forest-950/10 border border-forest-800/20 text-forest-800 font-mono text-[11px] font-semibold whitespace-nowrap shrink-0">
                      <CalendarCheck2 className="h-3.5 w-3.5 shrink-0" />
                      {lead.bookingCode} · {snapshot.config.currency}{' '}
                      {lead.bookingAmount?.toFixed(0)}
                    </span>
                  ) : lead.handoffActive ? (
                    <Badge tone="warning" dot>
                      <ShieldAlert className="h-3 w-3" /> Handoff Activo
                    </Badge>
                  ) : (
                    <Badge tone="neutral">En seguimiento IA</Badge>
                  )}

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!lead.handoffActive && isPendingHot && (
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => setCustomerHandoff(lead.customerPhone, true)}
                      >
                        Intervenir
                      </Button>
                    )}
                    <Link
                      href={`/inbox?phone=${encodeURIComponent(lead.customerPhone)}`}
                    >
                      <Button
                        variant="primary"
                        size="xs"
                        rightIcon={<ArrowUpRight className="h-3 w-3 text-mint-400" />}
                      >
                        Chat
                      </Button>
                    </Link>
                  </div>
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      )}
    </div>
  );
}