'use client';

import React from 'react';
import {
  Cpu,
  QrCode,
  Radio,
  Scissors,
  Sparkles,
  Compass,
  ShieldCheck,
} from 'lucide-react';
import { VerticalConfig, VerticalId } from '@/lib/types';

interface HeaderBarProps {
  activeVertical: VerticalId;
  config: VerticalConfig;
  whatsappDriver: 'CLOUD_API' | 'EVOLUTION';
  sseConnected: boolean;
  onSelectVertical: (vertical: VerticalId) => void;
  onOpenQrModal: () => void;
}

const VERTICAL_OPTIONS: Array<{
  id: VerticalId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'barberia', label: 'Barbería Don Piero', icon: Scissors },
  { id: 'salon-belleza', label: 'Salón & Spa Aura', icon: Sparkles },
  { id: 'turismo', label: 'Colca Tours AQP', icon: Compass },
];

export default function HeaderBar({
  activeVertical,
  config,
  whatsappDriver,
  sseConnected,
  onSelectVertical,
  onOpenQrModal,
}: HeaderBarProps) {
  return (
    <header className="glass-panel rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      {/* Identidad KIPU AI */}
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-sky-500 to-teal-500 flex items-center justify-center glow-ocean">
          <Cpu className="h-5 w-5 text-slate-950 stroke-[2.2]" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs uppercase tracking-widest px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-400/30">
              KIPU AI • WM-03-B
            </span>
            <span className="flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
              <span
                className={`h-2 w-2 rounded-full ${
                  sseConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
              />
              {sseConnected ? 'SSE Real-Time' : 'Reconectando'}
            </span>
          </div>
          <h1 className="text-base font-bold text-slate-100 tracking-tight mt-0.5">
            {config.businessName}{' '}
            <span className="text-xs font-normal text-slate-400">({config.city})</span>
          </h1>
        </div>
      </div>

      {/* Selector Config-Driven de Rubro en Caliente */}
      <div className="flex items-center bg-slate-950/80 p-1 rounded-xl border border-slate-800">
        {VERTICAL_OPTIONS.map((item) => {
          const Icon = item.icon;
          const isActive = activeVertical === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectVertical(item.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                isActive
                  ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-slate-950 shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Estado de Pasarela WhatsApp */}
      <div className="flex items-center gap-2.5">
        <div className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 text-xs text-slate-300">
          <ShieldCheck className="h-4 w-4 text-sky-400" />
          <span>Driver:</span>
          <strong className="font-mono text-sky-300">
            {whatsappDriver === 'CLOUD_API' ? 'Meta Cloud v21.0' : 'Evolution QR'}
          </strong>
        </div>

        <button
          onClick={onOpenQrModal}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-sky-300 text-xs font-semibold transition-all"
        >
          <QrCode className="h-4 w-4" />
          <span>Conector WhatsApp / QR</span>
          <Radio className="h-3.5 w-3.5 text-emerald-400 animate-pulse" />
        </button>
      </div>
    </header>
  );
}