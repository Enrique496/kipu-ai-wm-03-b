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
import { useDashboard } from '@/context/DashboardContext';
import {
  Badge,
  Button,
  Input,
  SegmentedControl,
  SurfaceCard,
} from '@/components/ui';
import { BantEvaluation, ChatMessage, LeadTemperature } from '@/lib/types';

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

export default function LeadsCrmPage() {
  const { snapshot, loading, setCustomerHandoff } = useDashboard();
  const [tempFilter, setTempFilter] = useState<'ALL' | LeadTemperature>('ALL');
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

    return Array.from(map.values()).sort((a, b) => b.score - a.score);
  }, [snapshot]);

  const filteredLeads = useMemo(() => {
    return leads.filter((lead) => {
      if (tempFilter !== 'ALL' && lead.temperature !== tempFilter) return false;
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
          CARGANDO EMBUDO BANT
        </Badge>
        <p className="text-xs text-ink-600">Sincronizando prospectos...</p>
      </SurfaceCard>
    );
  }

  if (!snapshot) return null;

  const hotCount = leads.filter((l) => l.temperature === 'CALIENTE').length;
  const warmCount = leads.filter((l) => l.temperature === 'TIBIO').length;
  const coldCount = leads.filter((l) => l.temperature === 'FRIO').length;

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge tone="forest" dot>
              LEAD SCORING BANT (0–100)
            </Badge>
            <Badge tone="neutral" mono>
              {leads.length} prospectos
            </Badge>
          </div>
          <h1 className="text-xl font-bold text-ink-900 tracking-tight">
            Embudo Comercial & Sincronización CRM
          </h1>
          <p className="text-xs text-ink-600">
            {snapshot.config.businessName} · Clasificación automática por Presupuesto, Autoridad, Necesidad y Tiempo
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SegmentedControl
            value={tempFilter}
            onChange={setTempFilter}
            options={[
              { id: 'ALL', label: 'Todos', badge: leads.length },
              { id: 'CALIENTE', label: 'Calientes', badge: hotCount },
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
          placeholder="Filtrar lead por nombre, número (+51...) o necesidad detectada..."
          leftAddon={<Search className="h-3.5 w-3.5" />}
        />
      </SurfaceCard>

      {/* Grilla de Tarjetas Lead */}
      {filteredLeads.length === 0 ? (
        <SurfaceCard className="py-12 text-center space-y-2">
          <p className="text-sm font-semibold text-ink-900">
            No hay leads en esta categoría todavía
          </p>
          <p className="text-xs text-ink-400">
            Inicia una conversación desde el Simulador Demo (Ctrl+K) o WhatsApp para calificar prospectos automáticamente.
          </p>
        </SurfaceCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredLeads.map((lead) => (
            <SurfaceCard
              key={lead.customerPhone}
              padding="md"
              className="flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                {/* Identidad + Temperatura */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-ink-900 truncate">
                      {lead.customerName}
                    </h2>
                    <p className="font-mono text-[11px] text-ink-400">
                      +{lead.customerPhone}
                    </p>
                  </div>

                  {lead.temperature === 'CALIENTE' ? (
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
                    className="h-full bg-forest-800 transition-all duration-300"
                    style={{ width: `${Math.min(100, lead.score)}%` }}
                  />
                </div>

                {/* Desglose BANT si existe */}
{lead.bant &&
  (lead.bant.budget !== undefined ||
    lead.bant.authority !== undefined ||
    lead.bant.need !== undefined ||
    lead.bant.timeline !== undefined) && (
    <div className="grid grid-cols-4 gap-1.5 text-center font-mono text-[10px]">
      {[
        { label: 'B', val: lead.bant.budget },
        { label: 'A', val: lead.bant.authority },
        { label: 'N', val: lead.bant.need },
        { label: 'T', val: lead.bant.timeline },
      ].map((item) => (
        <div key={item.label} className="p-1.5 rounded-lg bg-mist border border-edge">
          <span className="text-ink-400 block">{item.label}</span>
          <strong className="text-ink-900">
            {typeof item.val === 'boolean'
              ? item.val
                ? 'Sí'
                : 'No'
              : item.val ?? '—'}
          </strong>
        </div>
      ))}
    </div>
  )}

                {/* Resumen ejecutivo */}
                <p className="text-xs text-ink-600 line-clamp-2 leading-relaxed">
                  {lead.summary}
                </p>
              </div>

              {/* Estado CRM / Cita + Acciones */}
              <div className="pt-3 border-t border-edge flex items-center justify-between gap-2">
                {lead.hasConfirmedBooking ? (
                  <Badge tone="success" mono>
                    <CalendarCheck2 className="h-3 w-3" /> {lead.bookingCode} ·{' '}
                    {snapshot.config.currency} {lead.bookingAmount?.toFixed(0)}
                  </Badge>
                ) : lead.handoffActive ? (
                  <Badge tone="warning" dot>
                    <ShieldAlert className="h-3 w-3" /> Handoff Activo
                  </Badge>
                ) : (
                  <Badge tone="neutral">En seguimiento IA</Badge>
                )}

                <div className="flex items-center gap-1.5">
                  {!lead.handoffActive && lead.temperature === 'CALIENTE' && (
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => setCustomerHandoff(lead.customerPhone, true)}
                    >
                      Intervenir
                    </Button>
                  )}
                  <Link href="/inbox">
                    <Button
                      variant="primary"
                      size="xs"
                      rightIcon={<ArrowUpRight className="h-3 w-3" />}
                    >
                      Chat
                    </Button>
                  </Link>
                </div>
              </div>
            </SurfaceCard>
          ))}
        </div>
      )}
    </div>
  );
}