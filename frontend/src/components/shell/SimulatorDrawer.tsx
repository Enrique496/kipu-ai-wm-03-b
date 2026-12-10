'use client';

import React, { useState } from 'react';
import { Bot, Send, Sparkles, User, X, Zap } from 'lucide-react';
import { useDashboard } from '@/context/DashboardContext';
import { Badge, Button, IconButton, Input, SurfaceCard } from '@/components/ui';

const QUICK_PROMPTS_BY_VERTICAL: Record<string, string[]> = {
  barberia: [
    'Hola, ¿qué cortes y precios tienen?',
    'Quiero reservar hoy a las 16:00 con Don Piero',
    '¿Tienen espacio para barba con ozono a las 18:00?',
  ],
  'salon-belleza': [
    'Hola, quisiera información sobre manicure y spa',
    'Agendar cita hoy a las 15:00',
    'Necesito hablar con una asesora',
  ],
  turismo: [
    'Precio del tour al Cañón del Colca para 2 personas',
    'Reservar 3 cupos para mañana',
    '¿A qué hora salen los tours?',
  ],
};

export function SimulatorDrawer() {
  const { snapshot, simulatorOpen, setSimulatorOpen, simulateCustomerMessage } =
    useDashboard();

  const [customerName, setCustomerName] = useState('Mateo Salas');
  const [customerPhone, setCustomerPhone] = useState('51958412390');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [lastBotReply, setLastBotReply] = useState<string | null>(null);
  const [pausedNotice, setPausedNotice] = useState(false);

  if (!simulatorOpen) return null;

  const activeVertical = snapshot?.activeVertical || 'barberia';
  const quickPrompts =
    QUICK_PROMPTS_BY_VERTICAL[activeVertical] || QUICK_PROMPTS_BY_VERTICAL.barberia;

  const handleSend = async (customText?: string) => {
    const messageToSend = (customText ?? text).trim();
    if (!messageToSend || sending) return;

    setSending(true);
    try {
      const res = await simulateCustomerMessage({
        phone: customerPhone.trim() || '51958412390',
        name: customerName.trim() || 'Cliente Demo',
        text: messageToSend,
      });
      if (!customText) setText('');
      if (res) {
        setLastBotReply(res.replyText || null);
        setPausedNotice(res.pausedByHandoff);
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-forest-950/45 backdrop-blur-xs"
        onClick={() => setSimulatorOpen(false)}
      />

      <aside className="relative z-10 w-full max-w-md bg-surface border-l border-edge h-full flex flex-col shadow-2xl">
        {/* Cabecera */}
        <div className="p-4 border-b border-edge flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-forest-950 text-mint-400 flex items-center justify-center">
              <Zap className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-ink-900">Simulador WhatsApp E2E</h2>
              <p className="text-[11px] text-ink-400">
                Rubro activo: {snapshot?.config.businessName || activeVertical}
              </p>
            </div>
          </div>
          <IconButton label="Cerrar simulador" onClick={() => setSimulatorOpen(false)}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>

        {/* Cuerpo */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <SurfaceCard variant="tinted" padding="sm" className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-900">
                Identidad del Prospecto Simulado
              </span>
              <Badge tone="forest" mono>
                WEBHOOK INBOUND
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Input
                label="Nombre"
                leftAddon={<User className="h-3.5 w-3.5" />}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
              <Input
                label="Teléfono (wa_id)"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
              />
            </div>
          </SurfaceCard>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-ink-600 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-forest-800" />
              <span>Disparadores rápidos de demostración:</span>
            </p>
            <div className="flex flex-col gap-1.5">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={sending}
                  onClick={() => handleSend(prompt)}
                  className="text-left px-3 py-2 rounded-xl bg-mist hover:bg-[#d5dfd9] border border-edge text-xs text-ink-900 transition-colors disabled:opacity-50"
                >
                  “{prompt}”
                </button>
              ))}
            </div>
          </div>

          {pausedNotice && (
            <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-600/30 text-xs text-amber-900">
              Este número tiene <strong>Human Handoff activo</strong>: el mensaje ingresó a la bandeja pero la IA permaneció en silencio.
            </div>
          )}

          {lastBotReply && (
            <SurfaceCard variant="hero" padding="sm" className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-mint-300">
                <Bot className="h-3.5 w-3.5" />
                <span>RESPUESTA ENVIADA POR KIPU AI</span>
              </div>
              <p className="text-xs text-[#E6F2EE] whitespace-pre-line leading-relaxed">
                {lastBotReply}
              </p>
            </SurfaceCard>
          )}
        </div>

        {/* Formulario inferior */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-4 border-t border-edge bg-mist/60 flex items-center gap-2"
        >
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Escribe mensaje como cliente de WhatsApp..."
          />
          <Button
            type="submit"
            variant="primary"
            isLoading={sending}
            leftIcon={<Send className="h-3.5 w-3.5" />}
          >
            Enviar
          </Button>
        </form>
      </aside>
    </div>
  );
}