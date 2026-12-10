'use client';

import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  PlusCircle,
  Trash2,
  Users,
  CheckCircle2,
} from 'lucide-react';
import { SlotStatus, VerticalConfig } from '@/lib/types';

interface VisualScheduleProps {
  config: VerticalConfig;
  date: string;
  schedule: SlotStatus[];
  onQuickBookSlot: (payload: {
    resourceId: string;
    timeSlot: string;
    customerName: string;
    customerPhone: string;
    serviceId?: string;
    pax?: number;
  }) => Promise<void>;
  onCancelBooking: (bookingId: string) => Promise<void>;
}

export default function VisualSchedule({
  config,
  date,
  schedule,
  onQuickBookSlot,
  onCancelBooking,
}: VisualScheduleProps) {
  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    config.services[0]?.id || ''
  );
  const [quickClientName, setQuickClientName] = useState('Cliente Presencial');

  const uniqueHours = Array.from(new Set(schedule.map((s) => s.timeSlot)));

  return (
    <div className="glass-panel rounded-2xl flex flex-col h-full overflow-hidden">
      {/* Cabecera de Agenda Visual */}
      <div className="p-3.5 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-xl bg-teal-500/15 border border-teal-400/30 flex items-center justify-center text-teal-300">
            <Calendar className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-100">
              {config.mode === 'DAILY_CAPACITY'
                ? 'Control de Salidas y Cupos Diarios'
                : 'Matriz Horaria en Tiempo Real por Especialista'}
            </h2>
            <p className="text-[11px] text-slate-400">
              Fecha operativa: <span className="font-mono text-slate-300">{date}</span> • Clic en
              bloque libre para agendar al instante
            </p>
          </div>
        </div>

        {/* Controles para reserva rápida con 1 clic */}
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={quickClientName}
            onChange={(e) => setQuickClientName(e.target.value)}
            placeholder="Nombre cliente"
            className="w-36 bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-sky-400"
          />
          <select
            value={selectedServiceId || config.services[0]?.id}
            onChange={(e) => setSelectedServiceId(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-sky-400"
          >
            {config.services.map((srv) => (
              <option key={srv.id} value={srv.id}>
                {srv.name} ({config.currency} {srv.price})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Contenido adaptable según modo del rubro */}
      <div className="flex-1 p-3.5 overflow-y-auto min-h-[260px] max-h-[430px]">
        {config.mode === 'DAILY_CAPACITY' ? (
          <div className="space-y-3">
            {schedule.map((slot) => {
              const resource = config.resources.find((r) => r.id === slot.resourceId);
              const occupied = slot.totalCapacity - slot.remainingCapacity;
              const percent = Math.round((occupied / slot.totalCapacity) * 100);

              return (
                <div
                  key={slot.resourceId}
                  className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-mono text-sky-400">
                        Salida: {slot.timeSlot}
                      </span>
                      <h3 className="text-sm font-bold text-slate-100">{slot.resourceName}</h3>
                      <p className="text-xs text-slate-400">{resource?.role}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-lg font-bold font-mono tabular-nums text-teal-300">
                        {slot.remainingCapacity} libres
                      </span>
                      <p className="text-[11px] text-slate-400">
                        de {slot.totalCapacity} cupos totales
                      </p>
                    </div>
                  </div>

                  {/* Barra de capacidad */}
                  <div className="w-full h-2.5 rounded-full bg-slate-950 overflow-hidden border border-slate-800">
                    <div
                      className="h-full bg-gradient-to-r from-sky-500 to-teal-400 transition-all duration-300"
                      style={{ width: `${percent}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-1.5 text-xs text-slate-300">
                      <Users className="h-4 w-4 text-sky-400" />
                      <span>{occupied} pasajeros confirmados hoy</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {slot.booking && (
                        <button
                          onClick={() => onCancelBooking(slot.booking!.id)}
                          className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-300 text-xs flex items-center gap-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Liberar último ({slot.booking.customerName})</span>
                        </button>
                      )}
                      <button
                        disabled={!slot.available}
                        onClick={() =>
                          onQuickBookSlot({
                            resourceId: slot.resourceId,
                            timeSlot: slot.timeSlot,
                            customerName: quickClientName,
                            customerPhone: '51951234567',
                            serviceId: selectedServiceId || config.services[0]?.id,
                            pax: 2,
                          })
                        }
                        className="px-3 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40"
                      >
                        <PlusCircle className="h-3.5 w-3.5" />
                        <span>+2 Cupos Rápidos</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2">
            {/* Encabezado de columnas de especialistas */}
            <div className="grid grid-cols-4 gap-2 pb-2 border-b border-slate-800 sticky top-0 bg-slate-950/90 z-10 px-1">
              <div className="text-xs font-mono text-slate-400 flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-sky-400" />
                <span>HORA</span>
              </div>
              {config.resources.map((res) => (
                <div key={res.id} className="flex items-center gap-2">
                  <div className="h-6 w-6 rounded-lg bg-sky-500/20 border border-sky-400/30 text-sky-300 text-[11px] font-bold flex items-center justify-center">
                    {res.avatar}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-200 truncate">{res.name}</p>
                    <p className="text-[10px] text-slate-400 truncate">{res.role}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Filas horarias */}
            {uniqueHours.map((hour) => (
              <div key={hour} className="grid grid-cols-4 gap-2 items-stretch">
                <div className="font-mono text-xs text-slate-300 flex items-center px-2 py-2 rounded-xl bg-slate-900/50 border border-slate-800/60">
                  {hour}
                </div>

                {config.resources.map((res) => {
                  const cell = schedule.find(
                    (s) => s.timeSlot === hour && s.resourceId === res.id
                  );
                  const isAvailable = cell?.available ?? true;
                  const booking = cell?.booking;

                  if (!isAvailable && booking) {
                    return (
                      <div
                        key={`${hour}-${res.id}`}
                        className="p-2 rounded-xl bg-sky-500/15 border border-sky-400/40 flex flex-col justify-between group"
                      >
                        <div className="flex items-start justify-between gap-1">
                          <span className="text-[11px] font-bold text-sky-200 truncate">
                            {booking.customerName}
                          </span>
                          <button
                            onClick={() => onCancelBooking(booking.id)}
                            title="Cancelar y liberar bloque"
                            className="opacity-70 hover:opacity-100 text-rose-300 hover:text-rose-200"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="text-[10px] text-slate-300 truncate mt-0.5">
                          {booking.serviceName}
                        </p>
                        <div className="flex items-center justify-between mt-1 pt-1 border-t border-sky-400/20">
                          <span className="font-mono text-[10px] text-teal-300">
                            {config.currency} {booking.price}
                          </span>
                          <span className="font-mono text-[9px] text-sky-300">{booking.id}</span>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <button
                      key={`${hour}-${res.id}`}
                      onClick={() =>
                        onQuickBookSlot({
                          resourceId: res.id,
                          timeSlot: hour,
                          customerName: quickClientName,
                          customerPhone: '51958412390',
                          serviceId: selectedServiceId || config.services[0]?.id,
                        })
                      }
                      className="p-2 rounded-xl bg-slate-900/50 hover:bg-teal-500/15 border border-slate-800/80 hover:border-teal-400/40 text-left transition-all flex items-center justify-between group"
                    >
                      <span className="text-[11px] text-slate-400 group-hover:text-teal-200 flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3 text-emerald-400/80" />
                        Disponible
                      </span>
                      <PlusCircle className="h-3.5 w-3.5 text-slate-600 group-hover:text-teal-300" />
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}