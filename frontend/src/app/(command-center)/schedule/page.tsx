'use client';

import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  PlusCircle,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { useDashboard } from '@/context/DashboardContext';
import {
  Badge,
  Button,
  Input,
  SegmentedControl,
  SurfaceCard,
} from '@/components/ui';
import { cn } from '@/lib/cn';

export default function SchedulePage() {
  const { snapshot, loading, quickBookSlot, cancelBooking } = useDashboard();

  const [quickClientName, setQuickClientName] = useState('Cliente Presencial');
  const [quickClientPhone, setQuickClientPhone] = useState('51958412390');
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [resourceFilter, setResourceFilter] = useState<string>('all');
  const [busySlotKey, setBusySlotKey] = useState<string | null>(null);

  const schedule = snapshot?.schedule || [];
  const config = snapshot?.config;

  const uniqueHours = useMemo(
    () => Array.from(new Set(schedule.map((s) => s.timeSlot))),
    [schedule]
  );

  if (loading && !snapshot) {
    return (
      <SurfaceCard className="max-w-md mx-auto mt-16 text-center space-y-2">
        <Badge tone="forest" dot>
          CARGANDO AGENDA
        </Badge>
        <p className="text-xs text-ink-600">Sincronizando disponibilidad en vivo...</p>
      </SurfaceCard>
    );
  }

  if (!snapshot || !config) return null;

  const activeServiceId = selectedServiceId || config.services[0]?.id || '';
  const visibleResources =
    resourceFilter === 'all'
      ? config.resources
      : config.resources.filter((r) => r.id === resourceFilter);

  const handleQuickBook = async (payload: {
    resourceId: string;
    timeSlot: string;
    pax?: number;
  }) => {
    const key = `${payload.resourceId}-${payload.timeSlot}`;
    setBusySlotKey(key);
    try {
      await quickBookSlot({
        resourceId: payload.resourceId,
        timeSlot: payload.timeSlot,
        customerName: quickClientName.trim() || 'Cliente Presencial',
        customerPhone: quickClientPhone.trim() || '51958412390',
        serviceId: activeServiceId,
        pax: payload.pax,
      });
    } finally {
      setBusySlotKey(null);
    }
  };

  const handleCancel = async (bookingId: string) => {
    setBusySlotKey(bookingId);
    try {
      await cancelBooking(bookingId);
    } finally {
      setBusySlotKey(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge tone="forest" mono>
              {snapshot.date}
            </Badge>
            <Badge tone="mint" mono>
              {snapshot.kpis.occupancyRate}% ocupación
            </Badge>
          </div>
          <h1 className="text-xl font-bold text-ink-900 tracking-tight">
            {config.mode === 'DAILY_CAPACITY'
              ? 'Control de Salidas y Cupos Diarios'
              : 'Matriz Horaria por Especialista'}
          </h1>
          <p className="text-xs text-ink-600">
            {config.businessName} · Haz clic sobre cualquier bloque disponible para agendar en 1 segundo.
          </p>
        </div>

        {config.mode !== 'DAILY_CAPACITY' && config.resources.length > 1 && (
          <SegmentedControl
            value={resourceFilter}
            onChange={setResourceFilter}
            options={[
              { id: 'all', label: 'Todos' },
              ...config.resources.map((r) => ({ id: r.id, label: r.name })),
            ]}
          />
        )}
      </div>

      {/* Barra de Reserva Rápida con 1 Clic */}
      <SurfaceCard padding="sm" className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-4">
          <Input
            label="Nombre del cliente (para reserva rápida)"
            leftAddon={<User className="h-3.5 w-3.5" />}
            value={quickClientName}
            onChange={(e) => setQuickClientName(e.target.value)}
            placeholder="Ej. Carlos Mendoza"
          />
        </div>

        <div className="md:col-span-3">
          <Input
            label="Teléfono WhatsApp"
            value={quickClientPhone}
            onChange={(e) => setQuickClientPhone(e.target.value)}
            placeholder="519..."
          />
        </div>

        <div className="md:col-span-5 space-y-1">
          <label className="block text-xs font-medium text-ink-600">
            Servicio / Paquete a asignar
          </label>
          <select
            value={activeServiceId}
            onChange={(e) => setSelectedServiceId(e.target.value)}
            className="w-full h-9 rounded-xl px-3 bg-mist border border-edge text-xs text-ink-900 outline-none focus:border-forest-800"
          >
            {config.services.map((srv) => (
              <option key={srv.id} value={srv.id}>
                {srv.name} — {config.currency} {srv.price.toFixed(2)}
              </option>
            ))}
          </select>
        </div>
      </SurfaceCard>

      {/* Contenido Principal: Cupos Diarios vs Grilla por Especialista */}
      {config.mode === 'DAILY_CAPACITY' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {schedule.map((slot) => {
            const resource = config.resources.find((r) => r.id === slot.resourceId);
            const occupied = slot.totalCapacity - slot.remainingCapacity;
            const percent = Math.round((occupied / Math.max(1, slot.totalCapacity)) * 100);
            const slotKey = `${slot.resourceId}-${slot.timeSlot}`;

            return (
              <SurfaceCard key={slot.resourceId} padding="md" className="space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge tone="forest" mono>
                      Salida: {slot.timeSlot}
                    </Badge>
                    <h2 className="text-base font-bold text-ink-900 mt-1.5">
                      {slot.resourceName}
                    </h2>
                    <p className="text-xs text-ink-600">{resource?.role}</p>
                  </div>

                  <div className="text-right">
                    <span className="text-xl font-bold font-mono tabular-nums text-forest-800">
                      {slot.remainingCapacity}
                    </span>
                    <p className="text-[11px] text-ink-400">
                      de {slot.totalCapacity} cupos libres
                    </p>
                  </div>
                </div>

                {/* Barra de ocupación */}
                <div className="w-full h-2.5 rounded-full bg-mist border border-edge overflow-hidden">
                  <div
                    className="h-full bg-forest-800 transition-all duration-300"
                    style={{ width: `${percent}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-ink-600 flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-forest-800" />
                    {occupied} pasajeros confirmados
                  </span>

                  <div className="flex items-center gap-2">
                    {slot.booking && (
                      <Button
                        variant="danger"
                        size="xs"
                        isLoading={busySlotKey === slot.booking.id}
                        leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                        onClick={() => handleCancel(slot.booking!.id)}
                      >
                        Liberar ({slot.booking.customerName})
                      </Button>
                    )}

                    <Button
                      variant="primary"
                      size="xs"
                      disabled={!slot.available}
                      isLoading={busySlotKey === slotKey}
                      leftIcon={<PlusCircle className="h-3.5 w-3.5" />}
                      onClick={() =>
                        handleQuickBook({
                          resourceId: slot.resourceId,
                          timeSlot: slot.timeSlot,
                          pax: 2,
                        })
                      }
                    >
                      +2 Cupos
                    </Button>
                  </div>
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      ) : (
        <SurfaceCard padding="none" className="overflow-x-auto">
          <div className="min-w-[680px]">
            {/* Encabezado de Especialistas */}
            <div
              className="grid gap-3 px-4 py-3 bg-mist/80 border-b border-edge"
              style={{
                gridTemplateColumns: `100px repeat(${visibleResources.length}, minmax(0, 1fr))`,
              }}
            >
              <div className="text-xs font-mono font-semibold text-ink-600 flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-forest-800" />
                <span>BLOQUE</span>
              </div>

              {visibleResources.map((res) => (
                <div key={res.id} className="flex items-center gap-2.5">
                  <div className="h-7 w-7 rounded-lg bg-forest-800 text-mint-300 font-bold text-xs flex items-center justify-center shrink-0">
                    {res.avatar}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-ink-900 truncate">{res.name}</p>
                    <p className="text-[10px] text-ink-400 truncate">{res.role}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Filas Horarias */}
            <div className="divide-y divide-edge">
              {uniqueHours.map((hour) => (
                <div
                  key={hour}
                  className="grid gap-3 px-4 py-2.5 items-stretch"
                  style={{
                    gridTemplateColumns: `100px repeat(${visibleResources.length}, minmax(0, 1fr))`,
                  }}
                >
                  <div className="font-mono text-xs font-semibold text-ink-900 flex items-center">
                    <Calendar className="h-3.5 w-3.5 text-ink-400 mr-1.5" />
                    {hour}
                  </div>

                  {visibleResources.map((res) => {
                    const cell = schedule.find(
                      (s) => s.timeSlot === hour && s.resourceId === res.id
                    );
                    const isAvailable = cell?.available ?? true;
                    const booking = cell?.booking;
                    const slotKey = `${res.id}-${hour}`;

                    if (!isAvailable && booking) {
                      return (
                        <div
                          key={slotKey}
                          className="p-2.5 rounded-xl bg-forest-950 text-[#F4FAF8] border border-mint-400/25 flex flex-col justify-between"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold text-white truncate">
                              {booking.customerName}
                            </span>
                            <button
                              type="button"
                              disabled={busySlotKey === booking.id}
                              onClick={() => handleCancel(booking.id)}
                              title="Cancelar y liberar turno"
                              className="text-rose-300 hover:text-rose-200 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <p className="text-[11px] text-emerald-100/75 truncate mt-0.5">
                            {booking.serviceName}
                          </p>

                          <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-mint-400/15 font-mono text-[10px]">
                            <span className="text-mint-300 font-semibold">
                              {config.currency} {booking.price.toFixed(2)}
                            </span>
                            <span className="text-emerald-200/60">{booking.id}</span>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <button
                        key={slotKey}
                        type="button"
                        disabled={busySlotKey === slotKey}
                        onClick={() =>
                          handleQuickBook({ resourceId: res.id, timeSlot: hour })
                        }
                        className={cn(
                          'p-2.5 rounded-xl bg-mist/60 hover:bg-forest-100 border border-edge hover:border-forest-800/35',
                          'flex items-center justify-between transition-all text-left group disabled:opacity-50'
                        )}
                      >
                        <span className="text-xs text-ink-600 group-hover:text-forest-900 flex items-center gap-1.5">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          Disponible
                        </span>
                        <PlusCircle className="h-4 w-4 text-ink-400 group-hover:text-forest-800" />
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </SurfaceCard>
      )}
    </div>
  );
}