'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  MessageSquareText,
  PlusCircle,
  RotateCcw,
  Trash2,
  User,
  Users,
  Wallet,
  X,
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

function parseHourToMinutes(slot: string): number | null {
  const match = slot.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function getLocalIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function SchedulePage() {
  const { snapshot, loading, quickBookSlot, cancelBooking } = useDashboard();

  const [quickClientName, setQuickClientName] = useState('Cliente Presencial');
  const [quickClientPhone, setQuickClientPhone] = useState('51958412390');
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [resourceFilter, setResourceFilter] = useState<string>('all');
  const [busySlotKey, setBusySlotKey] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [paidBookingIds, setPaidBookingIds] = useState<string[]>([]);

  const schedule = snapshot?.schedule || [];
  const config = snapshot?.config;
  const activeDate = snapshot?.date || '';
  const storageKey = snapshot
    ? `kipu_paid_bookings_${snapshot.activeVertical}_${snapshot.date}`
    : '';

  // Persistencia local del estado "Cobrado" por fecha y negocio
  useEffect(() => {
    if (!storageKey || typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(storageKey);
      const parsed = raw ? (JSON.parse(raw) as string[]) : [];
      setPaidBookingIds(Array.isArray(parsed) ? parsed : []);
    } catch {
      setPaidBookingIds([]);
    }
  }, [storageKey]);

  const togglePaidBooking = (bookingId: string) => {
    setPaidBookingIds((prev) => {
      const next = prev.includes(bookingId)
        ? prev.filter((id) => id !== bookingId)
        : [...prev, bookingId];
      if (storageKey && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // Ignora errores de cuota en storage
        }
      }
      return next;
    });
  };

  const uniqueHours = useMemo(
    () =>
      Array.from(new Set(schedule.map((s) => s.timeSlot))).sort((a, b) =>
        a.localeCompare(b)
      ),
    [schedule]
  );

  // Resumen de caja del día (Agendado vs Cobrado)
  const dayFinancials = useMemo(() => {
    if (!snapshot) return { scheduled: 0, collected: 0, count: 0 };
    const confirmedToday = (snapshot.bookings || []).filter(
      (b) =>
        b.verticalId === snapshot.activeVertical &&
        b.status === 'CONFIRMED' &&
        b.date === snapshot.date
    );
    const scheduled = confirmedToday.reduce((sum, b) => sum + b.price, 0);
    const collected = confirmedToday
      .filter((b) => paidBookingIds.includes(b.id))
      .reduce((sum, b) => sum + b.price, 0);
    return { scheduled, collected, count: confirmedToday.length };
  }, [snapshot, paidBookingIds]);

  if (loading && !snapshot) {
    return (
      <SurfaceCard className="max-w-md mx-auto mt-16 text-center space-y-2">
        <Badge tone="forest" dot>
          CARGANDO AGENDA
        </Badge>
        <p className="text-xs text-ink-600">
          Sincronizando disponibilidad en vivo...
        </p>
      </SurfaceCard>
    );
  }

  if (!snapshot || !config) return null;

  const isDailyCapacity = config.mode === 'DAILY_CAPACITY';
  const isBarberVertical = snapshot.activeVertical === 'barberia';
  const activeServiceId = selectedServiceId || config.services[0]?.id || '';
  const visibleResources =
    resourceFilter === 'all'
      ? config.resources
      : config.resources.filter((r) => r.id === resourceFilter);

  const isViewingToday = activeDate === getLocalIsoDate();
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const freeSlotsCount = schedule.filter((s) => s.available).length;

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

  const handleConfirmCancel = async (bookingId: string) => {
    setBusySlotKey(bookingId);
    try {
      await cancelBooking(bookingId);
      setConfirmCancelId(null);
      setPaidBookingIds((prev) => prev.filter((id) => id !== bookingId));
    } finally {
      setBusySlotKey(null);
    }
  };

  const handleResetWalkIn = () => {
    setQuickClientName('Cliente Presencial');
    setQuickClientPhone('51958412390');
  };

  return (
    <div className="space-y-4">
      {/* Cabecera + Resumen de Caja */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <Badge tone="forest" mono>
              {snapshot.date}
            </Badge>
            <Badge tone="mint" mono>
              {snapshot.kpis.occupancyRate}% ocupación
            </Badge>
            {!isDailyCapacity && (
              <Badge tone="neutral" mono>
                {freeSlotsCount} huecos libres
              </Badge>
            )}
          </div>
          <h1 className="text-xl font-bold text-ink-900 tracking-tight">
            {isDailyCapacity
              ? 'Control de Salidas y Cupos Diarios'
              : isBarberVertical
              ? 'Agenda de Sillones por Barbero'
              : 'Matriz Horaria por Especialista'}
          </h1>
          <p className="text-xs text-ink-600">
            {config.businessName} · Haz clic en cualquier bloque libre para reservar un cliente presencial en 1 segundo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Píldora de Caja: Agendado vs Cobrado */}
          <div className="px-3 py-1.5 rounded-xl bg-forest-950 border border-forest-border text-[#F4F8F6] flex items-center gap-3 shadow-xs">
            <div className="flex items-center gap-1.5">
              <Wallet className="h-3.5 w-3.5 text-mint-400" />
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#93B5AC]">
                Agendado
              </span>
              <span className="font-mono text-xs font-bold tabular-nums">
                {config.currency} {dayFinancials.scheduled.toFixed(0)}
              </span>
            </div>
            <span className="h-3.5 w-px bg-forest-border" />
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#93B5AC]">
                Cobrado
              </span>
              <span className="font-mono text-xs font-bold text-mint-400 tabular-nums">
                {config.currency} {dayFinancials.collected.toFixed(0)}
              </span>
            </div>
          </div>

          {!isDailyCapacity && config.resources.length > 1 && (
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
      </div>

      {/* Barra de Reserva Rápida Presencial */}
      <SurfaceCard
        padding="sm"
        accent="mint"
        className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-4">
          <Input
            label="Nombre del cliente (reserva rápida / al paso)"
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

        <div className="md:col-span-4 space-y-1">
          <label className="block text-xs font-medium text-ink-600">
            Servicio / Paquete a asignar
          </label>
          <select
            value={activeServiceId}
            onChange={(e) => setSelectedServiceId(e.target.value)}
            className="w-full h-9 rounded-xl px-3 bg-mist border border-edge text-xs text-ink-900 outline-none focus:border-forest-800 focus:bg-surface transition-colors"
          >
            {config.services.map((srv) => (
              <option key={srv.id} value={srv.id}>
                {srv.name} — {config.currency} {srv.price.toFixed(2)} ({srv.durationMinutes} min)
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-1 flex justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            title="Restaurar datos de cliente al paso"
            onClick={handleResetWalkIn}
            className="w-full md:w-auto"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </SurfaceCard>

      {/* Contenido Principal: Cupos Diarios vs Grilla por Especialista */}
      {isDailyCapacity ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {schedule.map((slot) => {
            const resource = config.resources.find((r) => r.id === slot.resourceId);
            const occupied = slot.totalCapacity - slot.remainingCapacity;
            const percent = Math.round(
              (occupied / Math.max(1, slot.totalCapacity)) * 100
            );
            const slotKey = `${slot.resourceId}-${slot.timeSlot}`;
            const isConfirming =
              Boolean(slot.booking) && confirmCancelId === slot.booking?.id;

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
                    {slot.booking &&
                      (isConfirming ? (
                        <div className="flex items-center gap-1 bg-rose-500/10 border border-rose-500/30 rounded-lg px-2 py-1">
                          <span className="text-[10px] font-semibold text-rose-700">
                            ¿Liberar?
                          </span>
                          <button
                            type="button"
                            disabled={busySlotKey === slot.booking.id}
                            onClick={() => handleConfirmCancel(slot.booking!.id)}
                            className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold hover:bg-rose-700"
                          >
                            Sí
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(null)}
                            className="px-1.5 py-0.5 rounded bg-surface border border-edge text-ink-600 text-[10px] font-semibold"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <Button
                          variant="danger"
                          size="xs"
                          leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                          onClick={() => setConfirmCancelId(slot.booking!.id)}
                        >
                          Liberar ({slot.booking.customerName})
                        </Button>
                      ))}

                    <Button
                      variant="primary"
                      size="xs"
                      disabled={!slot.available}
                      isLoading={busySlotKey === slotKey}
                      leftIcon={<PlusCircle className="h-3.5 w-3.5 text-mint-400" />}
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
              className="grid gap-3 px-4 py-3 bg-mist/85 border-b border-edge"
              style={{
                gridTemplateColumns: `104px repeat(${visibleResources.length}, minmax(0, 1fr))`,
              }}
            >
              <div className="text-xs font-mono font-semibold text-ink-600 flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-forest-800" />
                <span>BLOQUE</span>
              </div>

              {visibleResources.map((res) => (
                <div key={res.id} className="flex items-center gap-2.5 min-w-0">
                  <div className="h-8 w-8 rounded-xl bg-forest-950 text-mint-400 border border-forest-border font-mono font-bold text-xs flex items-center justify-center shrink-0">
                    {res.avatar}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-ink-900 truncate">
                      {res.name}
                    </p>
                    <p className="text-[10px] text-ink-600 truncate">{res.role}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Filas Horarias */}
            <div className="divide-y divide-edge">
              {uniqueHours.map((hour) => {
                const slotMinutes = parseHourToMinutes(hour);
                const interval = config.slotIntervalMinutes || 60;
                const isCurrentBlock =
                  isViewingToday &&
                  slotMinutes !== null &&
                  nowMinutes >= slotMinutes &&
                  nowMinutes < slotMinutes + interval;
                const isPastBlock =
                  isViewingToday &&
                  slotMinutes !== null &&
                  nowMinutes >= slotMinutes + interval;

                return (
                  <div
                    key={hour}
                    className={cn(
                      'grid gap-3 px-4 py-2.5 items-stretch transition-colors',
                      isCurrentBlock && 'bg-mint-400/[0.08]'
                    )}
                    style={{
                      gridTemplateColumns: `104px repeat(${visibleResources.length}, minmax(0, 1fr))`,
                    }}
                  >
                    <div className="font-mono text-xs font-semibold text-ink-900 flex flex-col justify-center">
                      <span className="flex items-center gap-1.5">
                        <Calendar
                          className={cn(
                            'h-3.5 w-3.5',
                            isCurrentBlock ? 'text-forest-800' : 'text-ink-400'
                          )}
                        />
                        {hour}
                      </span>
                      {isCurrentBlock && (
                        <span className="mt-1 inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-forest-800">
                          <span className="h-1.5 w-1.5 rounded-full bg-mint-500 animate-pulse" />
                          En curso
                        </span>
                      )}
                    </div>

                    {visibleResources.map((res) => {
                      const cell = schedule.find(
                        (s) => s.timeSlot === hour && s.resourceId === res.id
                      );
                      const isAvailable = cell?.available ?? true;
                      const booking = cell?.booking;
                      const slotKey = `${res.id}-${hour}`;

                      if (!isAvailable && booking) {
                        const isPaid = paidBookingIds.includes(booking.id);
                        const isConfirming = confirmCancelId === booking.id;

                        return (
                          <div
                            key={slotKey}
                            className={cn(
                              'p-2.5 rounded-xl bg-forest-950 text-[#F4F8F6] border flex flex-col justify-between transition-all shadow-xs',
                              isPaid
                                ? 'border-mint-400/55 ring-1 ring-mint-400/20'
                                : 'border-forest-border'
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <span className="text-xs font-bold text-[#F4F8F6] truncate block">
                                  {booking.customerName}
                                </span>
                                <p className="text-[11px] text-[#B8D4CC] truncate mt-0.5">
                                  {booking.serviceName}
                                </p>
                              </div>

                              {/* Acciones seguras (Chat + Confirmación inline de borrado) */}
                              {isConfirming ? (
                                <div className="flex items-center gap-1 shrink-0 bg-[#09221D] border border-rose-400/40 rounded-lg px-1.5 py-0.5">
                                  <button
                                    type="button"
                                    disabled={busySlotKey === booking.id}
                                    onClick={() => handleConfirmCancel(booking.id)}
                                    title="Confirmar cancelación"
                                    className="px-1.5 py-0.5 rounded bg-[#E11D48] hover:bg-rose-600 text-white text-[10px] font-bold flex items-center gap-0.5"
                                  >
                                    <Check className="h-3 w-3" /> Sí
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmCancelId(null)}
                                    title="Mantener cita"
                                    className="p-0.5 rounded text-[#93B5AC] hover:text-white"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center gap-1 shrink-0">
                                  {booking.customerPhone && (
                                    <Link
                                      href={`/inbox?phone=${encodeURIComponent(
                                        booking.customerPhone
                                      )}`}
                                      title="Abrir chat de WhatsApp"
                                      className="p-1 rounded-md text-[#93B5AC] hover:text-mint-400 hover:bg-forest-active transition-colors"
                                    >
                                      <MessageSquareText className="h-3.5 w-3.5" />
                                    </Link>
                                  )}
                                  <button
                                    type="button"
                                    disabled={busySlotKey === booking.id}
                                    onClick={() => setConfirmCancelId(booking.id)}
                                    title="Cancelar y liberar turno"
                                    className="p-1 rounded-md text-rose-300/80 hover:text-rose-200 hover:bg-rose-500/20 transition-colors"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>

                            <div className="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-forest-border font-mono text-[10px]">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-mint-400 font-bold tabular-nums">
                                  {config.currency} {booking.price.toFixed(2)}
                                </span>
                                <span className="text-[#7FA69B] truncate">
                                  {booking.id}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() => togglePaidBooking(booking.id)}
                                className={cn(
                                  'px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider transition-colors shrink-0',
                                  isPaid
                                    ? 'bg-mint-400 text-forest-950'
                                    : 'bg-forest-900 hover:bg-forest-active text-[#93B5AC] border border-forest-border'
                                )}
                              >
                                {isPaid ? '✓ Cobrado' : 'Cobrar'}
                              </button>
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
                            'p-2.5 rounded-xl bg-mist/65 hover:bg-forest-950/[0.07] border border-edge hover:border-forest-800/45',
                            'flex items-center justify-between transition-all text-left group disabled:opacity-50',
                            isPastBlock && 'opacity-55 hover:opacity-100'
                          )}
                        >
                          <span className="text-xs text-ink-600 group-hover:text-forest-950 font-medium flex items-center gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5 text-forest-800" />
                            Disponible
                          </span>
                          <PlusCircle className="h-4 w-4 text-ink-400 group-hover:text-forest-800 transition-colors" />
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </SurfaceCard>
      )}
    </div>
  );
}