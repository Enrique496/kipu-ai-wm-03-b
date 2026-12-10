'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Bot,
  Send,
  ShieldAlert,
  Sparkles,
  User,
  Headset,
  Terminal,
  Flame,
  Plus,
  Users,
} from 'lucide-react';
import {
  ChatMessage,
  ConversationSummary,
  HandoffRecord,
  LeadTemperature,
  VerticalConfig,
} from '@/lib/types';

import { AgentTelemetryBadge } from './AgentTelemetryBadge';

interface LiveChatMonitorProps {
  config: VerticalConfig;
  messages: ChatMessage[];
  conversations?: ConversationSummary[];
  handoffs: HandoffRecord[];
  onSendSimulatedCustomerMessage: (payload: {
    phone: string;
    name: string;
    text: string;
  }) => Promise<void>;
  onSendHumanAgentReply: (payload: {
    phone: string;
    name: string;
    text: string;
  }) => Promise<void>;
  onToggleHandoff: (phone: string, active: boolean) => Promise<void>;
}

function getTempBadgeStyle(temp?: LeadTemperature) {
  if (temp === 'CALIENTE') {
    return 'bg-rose-500/20 text-rose-300 border-rose-400/40';
  }
  if (temp === 'TIBIO') {
    return 'bg-amber-500/20 text-amber-300 border-amber-400/40';
  }
  return 'bg-sky-500/15 text-sky-300 border-sky-400/30';
}

export default function LiveChatMonitor({
  config,
  messages,
  conversations = [],
  handoffs,
  onSendSimulatedCustomerMessage,
  onSendHumanAgentReply,
  onToggleHandoff,
}: LiveChatMonitorProps) {
  const [customerPhone, setCustomerPhone] = useState('51958412390');
  const [customerName, setCustomerName] = useState('Carlos Delgado');
  const [inputText, setInputText] = useState('');
  const [senderMode, setSenderMode] = useState<'CUSTOMER_SIM' | 'HUMAN_AGENT'>('CUSTOMER_SIM');
  const [sending, setSending] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);

  // Construir lista unificada de conversaciones activas
  const activeThreads = useMemo(() => {
    if (conversations.length > 0) return conversations;
    const map = new Map<string, ConversationSummary>();
    for (const m of messages) {
      const p = m.customerPhone.replace(/\D/g, '');
      const existing = map.get(p);
      if (!existing) {
        map.set(p, {
          customerPhone: p,
          customerName: m.customerName || `Cliente ${p.slice(-4)}`,
          lastMessage: m.text,
          lastSender: m.sender,
          lastTimestamp: m.timestamp,
          messageCount: 1,
          leadScore: m.leadScore,
          leadTemperature: m.leadTemperature,
          handoffActive: handoffs.some((h) => h.phone === p && h.active),
        });
      } else {
        existing.messageCount += 1;
        existing.lastMessage = m.text;
        existing.lastTimestamp = m.timestamp;
        if (typeof m.leadScore === 'number') {
          existing.leadScore = m.leadScore;
          existing.leadTemperature = m.leadTemperature;
        }
      }
    }
    return Array.from(map.values());
  }, [conversations, messages, handoffs]);

  const cleanSelectedPhone = customerPhone.replace(/\D/g, '');

  const filteredMessages = useMemo(() => {
    const threadMsgs = messages.filter(
      (m) => m.customerPhone.replace(/\D/g, '') === cleanSelectedPhone
    );
    return threadMsgs.length > 0 ? threadMsgs : messages.length === 0 ? [] : threadMsgs;
  }, [messages, cleanSelectedPhone]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [filteredMessages]);

  const activeHandoff = handoffs.find((h) => h.phone === cleanSelectedPhone);
  const isPausedByHuman = Boolean(activeHandoff?.active);

  const handleSelectThread = (thread: ConversationSummary) => {
    setCustomerPhone(thread.customerPhone);
    setCustomerName(thread.customerName);
  };

  const handleCreateNewTestThread = () => {
    const randomSuffix = Math.floor(100000 + Math.random() * 900000);
    setCustomerPhone(`519${randomSuffix}`);
    setCustomerName(`Cliente #${String(randomSuffix).slice(-3)}`);
    setSenderMode('CUSTOMER_SIM');
  };

  const quickPrompts =
    config.mode === 'DAILY_CAPACITY'
      ? [
          'Hola, ¿qué precios tienen los tours?',
          '¿Cuántos cupos libres hay hoy?',
          'Quiero reservar 2 cupos para el Colca',
          'Quiero hablar con un asesor humano',
        ]
      : [
          'Hola, ¿qué servicios y precios tienen?',
          '¿Qué horarios tienen disponibles hoy?',
          'Quiero reservar hoy a las 16:00',
          'Cancelar mi reserva',
        ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || sending) return;

    setSending(true);
    const textToSend = inputText;
    setInputText('');

    try {
      if (senderMode === 'CUSTOMER_SIM') {
        await onSendSimulatedCustomerMessage({
          phone: customerPhone,
          name: customerName,
          text: textToSend,
        });
      } else {
        await onSendHumanAgentReply({
          phone: customerPhone,
          name: customerName,
          text: textToSend,
        });
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="glass-panel rounded-2xl flex flex-col h-full overflow-hidden">
      {/* Cabecera de Monitor + Control Human Handoff Individual */}
      <div className="p-3.5 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-300">
            <Terminal className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              Inbox WhatsApp & NLU
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-sky-300">
                +{cleanSelectedPhone || customerPhone}
              </span>
            </h2>
            <p className="text-[11px] text-slate-400">
              Memoria 4 Turnos • Scoring BANT • Handoff Individual
            </p>
          </div>
        </div>

        {/* Switch de Pausa IA Individual por Cliente (TTL 30 min) */}
        <button
          onClick={() => onToggleHandoff(customerPhone, !isPausedByHuman)}
          title="Pausa o reactiva la IA únicamente para este número telefónico"
          className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
            isPausedByHuman
              ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
              : 'bg-slate-900/90 border-slate-700 text-slate-300 hover:border-sky-400/40'
          }`}
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          <span>{isPausedByHuman ? 'IA Pausada (Este Chat)' : 'IA Activa (Este Chat)'}</span>
        </button>
      </div>

      {/* Bandeja Multi-Cliente (Conversaciones Activas Simultáneas) */}
      <div className="px-3 py-2 bg-slate-950/75 border-b border-slate-800/80 flex items-center gap-1.5 overflow-x-auto">
        <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-slate-400 shrink-0 mr-1">
          <Users className="h-3 w-3 text-sky-400" />
          Chats ({activeThreads.length}):
        </span>

        {activeThreads.map((thread) => {
          const isSelected = thread.customerPhone === cleanSelectedPhone;
          return (
            <button
              key={thread.customerPhone}
              type="button"
              onClick={() => handleSelectThread(thread)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] border transition-all shrink-0 ${
                isSelected
                  ? 'bg-sky-500/20 border-sky-400/60 text-sky-100 font-semibold shadow-sm'
                  : 'bg-slate-900/90 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  thread.handoffActive
                    ? 'bg-amber-400 animate-pulse'
                    : thread.leadTemperature === 'CALIENTE'
                    ? 'bg-rose-400'
                    : thread.leadTemperature === 'TIBIO'
                    ? 'bg-amber-300'
                    : 'bg-emerald-400'
                }`}
              />
              <span className="max-w-[95px] truncate">{thread.customerName}</span>
              <span className="text-[10px] font-mono opacity-75">
                ·{thread.customerPhone.slice(-4)}
              </span>
              {thread.handoffActive && (
                <span className="text-[9px] font-mono px-1 rounded bg-amber-500/25 text-amber-300">
                  MANUAL
                </span>
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={handleCreateNewTestThread}
          title="Simular nuevo cliente concurrente"
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium bg-slate-900 border border-dashed border-slate-700 text-slate-300 hover:border-sky-400 hover:text-sky-300 shrink-0 transition-colors"
        >
          <Plus className="h-3 w-3" />
          <span>Nuevo Chat</span>
        </button>
      </div>

      {/* Chips de Prueba Rápida */}
      <div className="px-3.5 py-2 bg-slate-950/40 border-b border-slate-800/70 flex items-center gap-1.5 overflow-x-auto">
        <span className="text-[11px] font-mono text-slate-400 shrink-0">Simular WA:</span>
        {quickPrompts.map((prompt) => (
          <button
            key={prompt}
            onClick={() =>
              onSendSimulatedCustomerMessage({
                phone: customerPhone,
                name: customerName,
                text: prompt,
              })
            }
            className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-sky-500/20 border border-slate-800 hover:border-sky-400/40 text-slate-300 hover:text-sky-200 whitespace-nowrap transition-colors"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Flujo de Mensajes del Cliente Seleccionado con Telemetría NLU + BANT */}
      <div
        ref={scrollRef}
        className="flex-1 p-3.5 overflow-y-auto space-y-3 min-h-[250px] max-h-[370px]"
      >
        {filteredMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-8 px-4 text-slate-500 space-y-1.5">
            <Bot className="h-7 w-7 text-slate-600" />
            <p className="text-xs font-medium text-slate-400">
              Hilo listo para {customerName} (+{cleanSelectedPhone})
            </p>
            <p className="text-[11px]">
              Envía un mensaje abajo o selecciona otro cliente en la barra superior.
            </p>
          </div>
        ) : (
          filteredMessages.map((msg) => {
            const isCustomer = msg.sender === 'CUSTOMER';
            const isHumanAgent = msg.sender === 'HUMAN_AGENT';

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isCustomer ? 'items-start' : 'items-end'}`}
              >
                <div className="flex items-center gap-1.5 mb-1 px-1">
                  {isCustomer ? (
                    <User className="h-3 w-3 text-slate-400" />
                  ) : isHumanAgent ? (
                    <Headset className="h-3 w-3 text-amber-400" />
                  ) : (
                    <Bot className="h-3 w-3 text-sky-400" />
                  )}
                  <span className="text-[11px] font-medium text-slate-400">
                    {isCustomer
                      ? `${msg.customerName} (+${msg.customerPhone})`
                      : isHumanAgent
                      ? 'Agente Humano (Handoff)'
                      : 'KIPU AI Bot'}
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">
                    {new Date(msg.timestamp).toLocaleTimeString('es-PE', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>

                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                    isCustomer
                      ? 'bg-slate-900/95 border border-slate-800 text-slate-100 rounded-tl-sm'
                      : isHumanAgent
                      ? 'bg-amber-500/15 border border-amber-400/40 text-amber-100 rounded-tr-sm'
                      : 'bg-sky-500/15 border border-sky-400/30 text-slate-100 rounded-tr-sm'
                  }`}
                >
                  {msg.text}

                  {/* Telemetría del Enjambre Multi-Agente (AGENTE-0 a AGENTE-3 + API Key) */}
                  <AgentTelemetryBadge message={msg} />

                

                  {/* Badges de Intención NLU, Score BANT y Entidades Extraídas */}
                  {msg.intent && (
                    <div className="mt-2 pt-1.5 border-t border-slate-700/50 flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300">
                        <Sparkles className="h-2.5 w-2.5" />
                        {msg.intent}
                      </span>
                      {typeof msg.leadScore === 'number' && isCustomer && (
                        <span
                          title={msg.bant?.reason || 'Calificación comercial BANT'}
                          className={`inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded border ${getTempBadgeStyle(
                            msg.leadTemperature
                          )}`}
                        >
                          <Flame className="h-2.5 w-2.5" />
                          {msg.leadTemperature} ({msg.leadScore}/100)
                        </span>
                      )}
                      {msg.confidence && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300">
                          {Math.round(msg.confidence * 100)}% conf
                        </span>
                      )}
                      {msg.entities?.timeSlot && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-teal-500/20 text-teal-300">
                          🕒 {msg.entities.timeSlot}
                        </span>
                      )}
                      {msg.entities?.pax && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300">
                          👥 {msg.entities.pax} pax
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Consola de Envío Dual (Simular Cliente WhatsApp vs Responder como Humano) */}
      <form
        onSubmit={handleSubmit}
        className="p-3 bg-slate-950/80 border-t border-slate-800/80 space-y-2"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={() => setSenderMode('CUSTOMER_SIM')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                senderMode === 'CUSTOMER_SIM'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Simular Cliente WhatsApp
            </button>
            <button
              type="button"
              onClick={() => setSenderMode('HUMAN_AGENT')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                senderMode === 'HUMAN_AGENT'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Responder como Operador
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Nombre"
              className="w-28 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-[11px] text-slate-200 focus:outline-none focus:border-sky-400"
            />
            <input
              type="text"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="519..."
              className="w-28 font-mono bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-[11px] text-slate-200 focus:outline-none focus:border-sky-400"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={
              senderMode === 'CUSTOMER_SIM'
                ? 'Escribe un mensaje entrante de WhatsApp (ej. "Quiero reservar a las 17:00")...'
                : `Responder manualmente a ${customerName} (pausa IA solo en este chat)...`
            }
            className="flex-1 bg-slate-900/90 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
          />
          <button
            type="submit"
            disabled={sending}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
              senderMode === 'CUSTOMER_SIM'
                ? 'bg-gradient-to-r from-sky-500 to-teal-500 text-slate-950 hover:opacity-95'
                : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
            }`}
          >
            <Send className="h-3.5 w-3.5" />
            <span>{senderMode === 'CUSTOMER_SIM' ? 'Simular WA' : 'Enviar'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}