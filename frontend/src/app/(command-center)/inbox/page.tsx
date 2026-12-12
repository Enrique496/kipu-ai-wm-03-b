'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Bot,
  CalendarCheck2,
  Clock,
  Cpu,
  FileText,
  Flame,
  Headset,
  KeyRound,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  User,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useDashboard } from '@/context/DashboardContext';
import {
  Badge,
  Button,
  IconButton,
  Input,
  SegmentedControl,
  SurfaceCard,
  ToggleSwitch,
} from '@/components/ui';
import { ChatMessage, DashboardSnapshot, LeadTemperature } from '@/lib/types';
import { cn } from '@/lib/cn';

interface ThreadSummary {
  customerPhone: string;
  customerName: string;
  lastMessage: string;
  lastTimestamp: string;
  handoffActive: boolean;
  leadScore?: number;
  leadTemperature?: LeadTemperature;
  handoffSummary?: string;
  bantReason?: string;
  unreadCount: number;
}

function checkHandoffStatus(snapshot: DashboardSnapshot, phone: string): boolean {
  const fromConv = snapshot.conversations?.find(
    (c) => c.customerPhone === phone
  )?.handoffActive;
  if (typeof fromConv === 'boolean') return fromConv;

  const rawHandoffs = snapshot.handoffs as unknown;
  if (Array.isArray(rawHandoffs)) {
    return rawHandoffs.some(
      (h: { customerPhone?: string; active?: boolean }) =>
        h.customerPhone === phone && Boolean(h.active)
    );
  }
  if (rawHandoffs && typeof rawHandoffs === 'object') {
    const entry = (
      rawHandoffs as Record<string, { active?: boolean; pausedUntil?: string }>
    )[phone];
    if (!entry) return false;
    if (typeof entry.active === 'boolean') return entry.active;
    if (entry.pausedUntil) return new Date(entry.pausedUntil).getTime() > Date.now();
  }
  return false;
}

// Convierte *negritas* de WhatsApp en <strong> sin inyectar HTML crudo
function renderWhatsAppText(text: string): React.ReactNode {
  const parts = text.split(/(\*[^*\n]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(1, -1)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export default function InboxPage() {
  const { isSuperAdmin } = useAuth();
  const {
    snapshot,
    loading,
    simulateCustomerMessage,
    sendAgentReply,
    setCustomerHandoff,
  } = useDashboard();

  const [filter, setFilter] = useState<'all' | 'handoff' | 'hot'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPhone, setSelectedPhone] = useState<string>('');
  const [senderMode, setSenderMode] = useState<'HUMAN_AGENT' | 'CUSTOMER_SIM'>(
    'HUMAN_AGENT'
  );
  const [draftText, setDraftText] = useState('');
  const [sending, setSending] = useState(false);
  const [togglingHandoff, setTogglingHandoff] = useState(false);
  const [auditMode, setAuditMode] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(true);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Permite abrir un hilo específico desde Leads & CRM (/inbox?phone=...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const phoneParam = params.get('phone');
    if (phoneParam) {
      setSelectedPhone(phoneParam);
    }
  }, []);

  // Si no es SuperAdmin, mantiene siempre el modo de respuesta real
  useEffect(() => {
    if (!isSuperAdmin && senderMode !== 'HUMAN_AGENT') {
      setSenderMode('HUMAN_AGENT');
    }
  }, [isSuperAdmin, senderMode]);

  const threads = useMemo<ThreadSummary[]>(() => {
    if (!snapshot) return [];
    const verticalMessages = (snapshot.messages || []).filter(
      (m) => m.verticalId === snapshot.activeVertical
    );

    const map = new Map<string, ThreadSummary>();

    for (const conv of snapshot.conversations || []) {
      map.set(conv.customerPhone, {
        customerPhone: conv.customerPhone,
        customerName: conv.customerName || 'Cliente WhatsApp',
        lastMessage: conv.lastMessage || '',
        lastTimestamp: new Date().toISOString(),
        handoffActive: checkHandoffStatus(snapshot, conv.customerPhone),
        leadScore: conv.leadScore,
        leadTemperature: conv.leadTemperature,
        unreadCount: 0,
      });
    }

    for (const msg of verticalMessages) {
      const existing = map.get(msg.customerPhone);
      map.set(msg.customerPhone, {
        customerPhone: msg.customerPhone,
        customerName:
          msg.sender === 'CUSTOMER' && msg.customerName
            ? msg.customerName
            : existing?.customerName || msg.customerName || 'Cliente WhatsApp',
        lastMessage: msg.text,
        lastTimestamp: msg.timestamp,
        handoffActive: checkHandoffStatus(snapshot, msg.customerPhone),
        leadScore: msg.leadScore ?? existing?.leadScore,
        leadTemperature: msg.leadTemperature ?? existing?.leadTemperature,
        handoffSummary: msg.handoffSummary ?? existing?.handoffSummary,
        bantReason: msg.bant?.reason ?? existing?.bantReason,
        unreadCount: existing?.unreadCount ?? 0,
      });
    }

    if (map.size === 0) {
      map.set('51958412390', {
        customerPhone: '51958412390',
        customerName: 'Mateo Salas (Demo)',
        lastMessage: 'Listo para iniciar conversación de prueba',
        lastTimestamp: new Date().toISOString(),
        handoffActive: false,
        leadScore: 50,
        leadTemperature: 'TIBIO',
        unreadCount: 0,
      });
    }

    return Array.from(map.values()).sort(
      (a, b) =>
        new Date(b.lastTimestamp).getTime() - new Date(a.lastTimestamp).getTime()
    );
  }, [snapshot]);

  useEffect(() => {
    if (threads.length === 0) return;
    const exists = threads.some((t) => t.customerPhone === selectedPhone);
    if (!selectedPhone || !exists) {
      setSelectedPhone(threads[0].customerPhone);
    }
  }, [threads, selectedPhone]);

  const filteredThreads = useMemo(() => {
    return threads.filter((t) => {
      if (filter === 'handoff' && !t.handoffActive) return false;
      if (
        filter === 'hot' &&
        t.leadTemperature !== 'CALIENTE' &&
        (t.leadScore ?? 0) < 70
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          t.customerName.toLowerCase().includes(q) ||
          t.customerPhone.includes(q) ||
          t.lastMessage.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [threads, filter, searchQuery]);

  const activeThread =
    threads.find((t) => t.customerPhone === selectedPhone) || threads[0];

  const threadMessages = useMemo<ChatMessage[]>(() => {
    if (!snapshot || !activeThread) return [];
    return (snapshot.messages || []).filter(
      (m) =>
        m.verticalId === snapshot.activeVertical &&
        m.customerPhone === activeThread.customerPhone
    );
  }, [snapshot, activeThread]);

  // Cita confirmada vinculada al teléfono activo
  const activeBooking = useMemo(() => {
    if (!snapshot || !activeThread) return null;
    return (
      (snapshot.bookings || []).find(
        (b) =>
          b.verticalId === snapshot.activeVertical &&
          b.status === 'CONFIRMED' &&
          b.customerPhone === activeThread.customerPhone
      ) || null
    );
  }, [snapshot, activeThread]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [threadMessages.length]);

  if (loading && !snapshot) {
    return (
      <SurfaceCard className="max-w-md mx-auto mt-16 text-center space-y-2">
        <Badge tone="forest" dot>
          SINCRONIZANDO BANDEJA
        </Badge>
        <p className="text-xs text-ink-600">Cargando hilos conversacionales...</p>
      </SurfaceCard>
    );
  }

  if (!snapshot || !activeThread) return null;

  const isBarberClientView =
    !isSuperAdmin && snapshot.activeVertical === 'barberia';

  const handoffCount = threads.filter((t) => t.handoffActive).length;
  const hotCount = threads.filter(
    (t) => t.leadTemperature === 'CALIENTE' || (t.leadScore ?? 0) >= 70
  ).length;

  const handleToggleHandoff = async (nextBotActive: boolean) => {
    setTogglingHandoff(true);
    try {
      await setCustomerHandoff(activeThread.customerPhone, !nextBotActive);
    } finally {
      setTogglingHandoff(false);
    }
  };

  const handleCreateTestClient = () => {
    const suffix = Math.floor(1000 + Math.random() * 9000);
    const newPhone = `51955${suffix}`;
    setSelectedPhone(newPhone);
    setSenderMode('CUSTOMER_SIM');
    simulateCustomerMessage({
      phone: newPhone,
      name: `Cliente #${suffix}`,
      text: 'Hola, quisiera información sobre sus servicios y horarios disponibles hoy.',
    });
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draftText.trim();
    if (!text || sending) return;

    setSending(true);
    try {
      if (senderMode === 'HUMAN_AGENT' || !isSuperAdmin) {
        await sendAgentReply({
          phone: activeThread.customerPhone,
          name: activeThread.customerName,
          text,
        });
      } else {
        await simulateCustomerMessage({
          phone: activeThread.customerPhone,
          name: activeThread.customerName,
          text,
        });
      }
      setDraftText('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 lg:h-[calc(100vh-3.5rem)]">
      {/* Cabecera compacta anclada arriba (sin recortes) */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div>
          <h1 className="text-xl font-bold text-ink-900 tracking-tight">
            {isBarberClientView
              ? 'WhatsApp Live & Atención Manual'
              : 'Bandeja Multi-Cliente & Human Handoff'}
          </h1>
          <p className="text-xs text-ink-600">
            {snapshot.config.businessName} · Conversaciones en vivo por número de WhatsApp
          </p>
        </div>

        {isSuperAdmin && (
          <div className="flex flex-wrap items-center gap-3">
            <ToggleSwitch
              checked={auditMode}
              onChange={setAuditMode}
              label="Modo Auditoría Enjambre"
              description="Ver agentes 0–3, llaves y tokens"
            />
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={handleCreateTestClient}
            >
              Nuevo Hilo Prueba
            </Button>
          </div>
        )}
      </div>

      {/* Contenedor operativo de 3 columnas con scroll interno independiente */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 flex-1 min-h-0">
        {/* COLUMNA 1: Lista de Conversaciones (3/12) */}
        <SurfaceCard
          padding="none"
          className="lg:col-span-3 flex flex-col overflow-hidden min-h-[380px] lg:min-h-0"
        >
          <div className="p-2.5 border-b border-edge space-y-2 shrink-0">
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar cliente o teléfono..."
              leftAddon={<Search className="h-3.5 w-3.5" />}
            />

            {/* Filtro compacto de 3 columnas que nunca corta texto */}
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-mist border border-edge">
              {[
                { id: 'all' as const, label: 'Todos', count: threads.length },
                { id: 'handoff' as const, label: 'Manual', count: handoffCount },
                { id: 'hot' as const, label: 'Hot', count: hotCount },
              ].map((tab) => {
                const isActive = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={cn(
                      'px-1.5 py-1 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors min-w-0',
                      isActive
                        ? 'bg-forest-950 text-[#F4F8F6] shadow-xs'
                        : 'text-ink-600 hover:text-ink-900'
                    )}
                  >
                    <span className="truncate">{tab.label}</span>
                    <span
                      className={cn(
                        'font-mono text-[10px] px-1 rounded-full leading-tight tabular-nums shrink-0',
                        isActive
                          ? 'bg-mint-400/20 text-mint-400'
                          : 'bg-surface text-ink-600'
                      )}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-edge">
            {filteredThreads.length === 0 ? (
              <div className="p-6 text-center text-xs text-ink-400">
                No hay conversaciones con ese filtro.
              </div>
            ) : (
              filteredThreads.map((thread) => {
                const isSelected =
                  thread.customerPhone === activeThread.customerPhone;
                const hasBooking = (snapshot.bookings || []).some(
                  (b) =>
                    b.verticalId === snapshot.activeVertical &&
                    b.status === 'CONFIRMED' &&
                    b.customerPhone === thread.customerPhone
                );

                return (
                  <button
                    key={thread.customerPhone}
                    type="button"
                    onClick={() => setSelectedPhone(thread.customerPhone)}
                    className={cn(
                      'w-full p-3 text-left transition-colors flex flex-col gap-1 border-l-[3px]',
                      isSelected
                        ? 'bg-forest-950/[0.08] border-l-forest-800'
                        : 'border-l-transparent hover:bg-mist/70'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-ink-900 truncate">
                        {thread.customerName}
                      </span>
                      {thread.handoffActive ? (
                        <Badge tone="warning" dot>
                          MANUAL
                        </Badge>
                      ) : hasBooking ? (
                        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-forest-950 text-mint-400 shrink-0">
                          CITA
                        </span>
                      ) : thread.leadTemperature === 'CALIENTE' ? (
                        <Badge tone="hot" mono>
                          {thread.leadScore ?? 85}
                        </Badge>
                      ) : (
                        <Badge tone="neutral" mono>
                          IA
                        </Badge>
                      )}
                    </div>

                    <p className="font-mono text-[10px] text-ink-400">
                      +{thread.customerPhone}
                    </p>
                    <p className="text-[11px] text-ink-600 line-clamp-1">
                      {thread.lastMessage.replace(/\*/g, '')}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </SurfaceCard>

        {/* COLUMNA 2: Hilo de Chat en Vivo (6/12 o 9/12 si inspector está oculto) */}
        <SurfaceCard
          padding="none"
          className={cn(
            'flex flex-col overflow-hidden min-h-[460px] lg:min-h-0',
            inspectorOpen ? 'lg:col-span-6' : 'lg:col-span-9'
          )}
        >
          {/* Cabecera del Chat + Switch Individual de Handoff */}
          <div className="px-4 py-2.5 border-b border-edge bg-surface flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-full bg-forest-950 text-mint-400 border border-forest-border font-bold text-xs flex items-center justify-center shrink-0">
                {activeThread.customerName.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold text-ink-900 truncate">
                    {activeThread.customerName}
                  </h2>
                  <span className="font-mono text-[11px] text-ink-400">
                    +{activeThread.customerPhone}
                  </span>
                </div>
                <p className="text-[11px] text-ink-600 truncate">
                  {activeThread.handoffActive
                    ? 'Bot silenciado por 30 min · Atendiendo operador humano'
                    : isBarberClientView
                    ? 'Asistente WhatsApp respondiendo automáticamente'
                    : 'Atención autónoma activa (Gemini 2.5 Flash + Reglas)'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <ToggleSwitch
                checked={!activeThread.handoffActive}
                disabled={togglingHandoff}
                onChange={handleToggleHandoff}
                tone={activeThread.handoffActive ? 'amber' : 'forest'}
                label={activeThread.handoffActive ? 'IA Pausada' : 'IA Activa'}
              />
              <IconButton
                size="sm"
                label={inspectorOpen ? 'Ocultar detalle' : 'Mostrar detalle'}
                onClick={() => setInspectorOpen((prev) => !prev)}
              >
                {inspectorOpen ? (
                  <PanelRightClose className="h-4 w-4" />
                ) : (
                  <PanelRightOpen className="h-4 w-4" />
                )}
              </IconButton>
            </div>
          </div>

          {/* Área de Mensajes */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-canvas/65">
            {threadMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-ink-400 space-y-1">
                <Bot className="h-7 w-7 text-forest-800/60" />
                <p className="text-xs font-medium text-ink-600">
                  Sin mensajes registrados en este hilo
                </p>
                <p className="text-[11px]">
                  Escribe abajo para responder directamente al cliente por WhatsApp.
                </p>
              </div>
            ) : (
              threadMessages.map((msg) => {
                const isCustomer = msg.sender === 'CUSTOMER';
                const isHuman = msg.sender === 'HUMAN_AGENT';

                return (
                  <div
                    key={msg.id}
                    className={cn(
                      'flex flex-col',
                      isCustomer ? 'items-start' : 'items-end'
                    )}
                  >
                    <div className="flex items-center gap-1.5 mb-1 px-1 text-[10px] text-ink-400">
                      {isCustomer ? (
                        <User className="h-3 w-3" />
                      ) : isHuman ? (
                        <Headset className="h-3 w-3 text-[#D97706]" />
                      ) : (
                        <Bot className="h-3 w-3 text-forest-800" />
                      )}
                      <span className="font-medium">
                        {isCustomer
                          ? msg.customerName
                          : isHuman
                          ? 'Operador Humano'
                          : 'KIPU AI'}
                      </span>
                      <span className="font-mono">
                        {new Date(msg.timestamp).toLocaleTimeString('es-PE', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <div
                      className={cn(
                        'max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line shadow-xs border break-words',
                        isCustomer
                          ? 'bg-surface border-edge text-ink-900 rounded-tl-sm'
                          : isHuman
                          ? 'bg-[#D97706]/15 border-[#D97706]/35 text-ink-900 rounded-tr-sm'
                          : 'bg-forest-950 border-forest-border text-[#F4F8F6] rounded-tr-sm'
                      )}
                    >
                      {renderWhatsAppText(msg.text)}

                      {/* Telemetría técnica visible solo en Modo Auditoría (SuperAdmin) */}
                      {isSuperAdmin && auditMode && (msg.intent || msg.agentUsed) && (
                        <div className="mt-2 pt-2 border-t border-mint-400/20 flex flex-wrap gap-1.5">
                          {msg.agentUsed && (
                            <Badge tone="darkMint" mono>
                              <Cpu className="h-2.5 w-2.5" /> {msg.agentUsed}
                            </Badge>
                          )}
                          {msg.intent && (
                            <Badge tone="neutral" mono>
                              <Sparkles className="h-2.5 w-2.5" /> {msg.intent}
                            </Badge>
                          )}
                          {msg.apiKeyAlias && (
                            <Badge tone="neutral" mono>
                              <KeyRound className="h-2.5 w-2.5" /> {msg.apiKeyAlias}
                              {msg.tokenUsage?.totalTokens
                                ? ` · ${msg.tokenUsage.totalTokens} tok`
                                : ''}
                            </Badge>
                          )}
                          {msg.entities?.timeSlot && (
                            <Badge tone="mint" mono>
                              Hora: {msg.entities.timeSlot}
                            </Badge>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Consola Inferior de Envío Anclada */}
          <form
            onSubmit={handleSendMessage}
            className="p-3 border-t border-edge bg-surface space-y-2 shrink-0"
          >
            {isSuperAdmin && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <SegmentedControl
                  variant="mist"
                  size="sm"
                  value={senderMode}
                  onChange={setSenderMode}
                  options={[
                    { id: 'HUMAN_AGENT', label: 'Responder como Operador' },
                    { id: 'CUSTOMER_SIM', label: 'Simular Cliente WA' },
                  ]}
                />
                {senderMode === 'HUMAN_AGENT' && (
                  <span className="text-[11px] text-ink-400 hidden sm:inline">
                    Pausa la IA automáticamente por 30 min
                  </span>
                )}
              </div>
            )}

            <div className="flex items-center gap-2">
              <Input
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                placeholder={
                  senderMode === 'HUMAN_AGENT' || !isSuperAdmin
                    ? `Escribir respuesta a ${activeThread.customerName}...`
                    : `Simular mensaje entrante de ${activeThread.customerName}...`
                }
              />
              <Button
                type="submit"
                variant={
                  senderMode === 'HUMAN_AGENT' || !isSuperAdmin ? 'primary' : 'dark'
                }
                isLoading={sending}
                leftIcon={<Send className="h-3.5 w-3.5 text-mint-400" />}
              >
                Enviar
              </Button>
            </div>
          </form>
        </SurfaceCard>

        {/* COLUMNA 3: Inspector Contextual + Cita Vinculada (3/12) */}
        {inspectorOpen && (
          <SurfaceCard
            padding="md"
            className="lg:col-span-3 flex flex-col justify-between overflow-y-auto space-y-3.5 min-h-0"
          >
            <div className="space-y-3.5">
              {/* Estado / Calificación Comercial */}
              <div>
                <p className="text-[10px] font-mono uppercase tracking-wider text-ink-400">
                  {isBarberClientView
                    ? 'Intención de Reserva'
                    : 'Calificación Comercial'}
                </p>
                <div className="flex items-center justify-between mt-1.5 gap-2">
                  <span className="text-2xl font-bold font-mono tabular-nums text-ink-900">
                    {activeThread.leadScore ?? 50}
                    <span className="text-xs font-normal text-ink-400">/100</span>
                  </span>
                  {activeBooking ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-forest-950 text-mint-400 text-[10px] font-mono font-bold">
                      <CalendarCheck2 className="h-3 w-3" /> AGENDADO
                    </span>
                  ) : (
                    <Badge
                      tone={
                        activeThread.leadTemperature === 'CALIENTE'
                          ? 'hot'
                          : activeThread.leadTemperature === 'FRIO'
                          ? 'cold'
                          : 'warning'
                      }
                    >
                      <Flame className="h-3 w-3" />{' '}
                      {activeThread.leadTemperature || 'TIBIO'}
                    </Badge>
                  )}
                </div>

                <div className="w-full h-2 rounded-full bg-mist mt-2 overflow-hidden border border-edge">
                  <div
                    className={cn(
                      'h-full transition-all duration-300',
                      activeBooking
                        ? 'bg-mint-500'
                        : activeThread.leadTemperature === 'CALIENTE'
                        ? 'bg-[#E11D48]'
                        : 'bg-forest-800'
                    )}
                    style={{
                      width: `${Math.min(100, activeThread.leadScore ?? 50)}%`,
                    }}
                  />
                </div>
              </div>

              {/* Tarjeta de Cita Vinculada (aprovecha el espacio operativo) */}
              {activeBooking ? (
                <div className="p-3.5 rounded-xl bg-forest-950 text-[#F4F8F6] border border-forest-border space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-mint-400 font-semibold">
                      <CalendarCheck2 className="h-3.5 w-3.5" /> Cita Confirmada
                    </span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-forest-900 text-[#93B5AC] border border-forest-border">
                      {activeBooking.id}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs text-[#E2EFEA]">
                      <Clock className="h-3.5 w-3.5 text-mint-400" />
                      <span className="font-mono font-semibold">
                        {activeBooking.timeSlot}
                      </span>
                      <span className="text-[11px] text-[#93B5AC]">
                        ({activeBooking.date})
                      </span>
                    </div>
                    <span className="font-mono text-sm font-bold text-mint-400 tabular-nums">
                      {snapshot.config.currency} {activeBooking.price.toFixed(2)}
                    </span>
                  </div>

                  <Link
                    href="/schedule"
                    className="w-full py-1.5 px-2.5 rounded-lg bg-forest-active hover:bg-forest-800 border border-mint-400/25 text-xs font-semibold text-mint-400 flex items-center justify-center gap-1.5 transition-colors"
                  >
                    Ver en Agenda <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-mist/60 border border-dashed border-edge space-y-2">
                  <p className="text-[11px] font-semibold text-ink-900">
                    Sin cita asignada aún
                  </p>
                  <p className="text-[11px] text-ink-600 leading-snug">
                    Si el cliente confirma horario por chat, aparecerá aquí automáticamente.
                  </p>
                  <Link
                    href="/schedule"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-forest-800 hover:underline"
                  >
                    Agendar manualmente <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
              )}

              {/* Resumen Ejecutivo */}
              <div className="p-3 rounded-xl bg-mist/80 border border-edge space-y-1.5">
                <p className="text-[11px] font-bold text-ink-900 flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 text-forest-800" />
                  {isBarberClientView
                    ? 'Resumen del Cliente'
                    : 'Resumen Ejecutivo (Agente 3)'}
                </p>
                <p className="text-xs text-ink-600 leading-relaxed">
                  {activeThread.handoffSummary ||
                    activeThread.bantReason ||
                    'Cliente explorando servicios y horarios disponibles.'}
                </p>
              </div>

              {/* Estado de Control Handoff */}
              <div className="p-3 rounded-xl bg-mist/50 border border-edge space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-ink-600">Estado del canal:</span>
                  <Badge
                    tone={activeThread.handoffActive ? 'warning' : 'success'}
                    dot
                  >
                    {activeThread.handoffActive ? 'Human Handoff' : 'Bot Autónomo'}
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-ink-600">Mensajes en hilo:</span>
                  <span className="font-mono font-semibold text-ink-900 tabular-nums">
                    {threadMessages.length}
                  </span>
                </div>
              </div>
            </div>

            {activeThread.handoffActive && (
              <div className="p-3 rounded-xl bg-[#D97706]/15 border border-[#D97706]/35 space-y-2 shrink-0">
                <p className="text-[11px] font-semibold text-amber-900 flex items-center gap-1.5">
                  <ShieldAlert className="h-3.5 w-3.5 text-[#D97706]" />
                  Control Manual Activo
                </p>
                <Button
                  variant="outline"
                  size="xs"
                  className="w-full"
                  onClick={() => handleToggleHandoff(true)}
                >
                  Devolver Control a la IA
                </Button>
              </div>
            )}
          </SurfaceCard>
        )}
      </div>
    </div>
  );
}