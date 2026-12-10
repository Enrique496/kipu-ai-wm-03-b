'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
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

export default function InboxPage() {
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
  const [senderMode, setSenderMode] = useState<'HUMAN_AGENT' | 'CUSTOMER_SIM'>('HUMAN_AGENT');
  const [draftText, setDraftText] = useState('');
  const [sending, setSending] = useState(false);
  const [togglingHandoff, setTogglingHandoff] = useState(false);
  const [auditMode, setAuditMode] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(true);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Construye hilos unificados por teléfono para el rubro activo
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

  // Selecciona automáticamente el primer hilo disponible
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

  const handoffCount = threads.filter((t) => t.handoffActive).length;
  const hotCount = threads.filter(
    (t) => t.leadTemperature === 'CALIENTE' || (t.leadScore ?? 0) >= 70
  ).length;

  const handleToggleHandoff = async (nextBotActive: boolean) => {
    setTogglingHandoff(true);
    try {
      // nextBotActive = true significa pausar handoff (active = false)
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
      if (senderMode === 'HUMAN_AGENT') {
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
    <div className="space-y-4">
      {/* Cabecera de página */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-ink-900 tracking-tight">
            Bandeja Multi-Cliente & Human Handoff
          </h1>
          <p className="text-xs text-ink-600">
            {snapshot.config.businessName} · Aislamiento individual por número de WhatsApp
          </p>
        </div>

        <div className="flex items-center gap-3">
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
      </div>

      {/* Contenedor operativo de 3 columnas con altura ajustada al viewport */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:h-[calc(100vh-11.5rem)] min-h-[540px]">
        {/* COLUMNA 1: Lista de Conversaciones (3/12) */}
        <SurfaceCard
          padding="none"
          className="lg:col-span-3 flex flex-col overflow-hidden"
        >
          <div className="p-3 border-b border-edge space-y-2.5">
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar cliente o teléfono..."
              leftAddon={<Search className="h-3.5 w-3.5" />}
            />
            <SegmentedControl
              variant="mist"
              size="sm"
              className="w-full justify-between"
              value={filter}
              onChange={setFilter}
              options={[
                { id: 'all', label: 'Todos', badge: threads.length },
                { id: 'handoff', label: 'Handoff', badge: handoffCount },
                { id: 'hot', label: 'Calientes', badge: hotCount },
              ]}
            />
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-edge">
            {filteredThreads.length === 0 ? (
              <div className="p-6 text-center text-xs text-ink-400">
                No hay conversaciones con ese filtro.
              </div>
            ) : (
              filteredThreads.map((thread) => {
                const isSelected = thread.customerPhone === activeThread.customerPhone;
                return (
                  <button
                    key={thread.customerPhone}
                    type="button"
                    onClick={() => setSelectedPhone(thread.customerPhone)}
                    className={cn(
                      'w-full p-3 text-left transition-colors flex flex-col gap-1.5',
                      isSelected ? 'bg-forest-100/80' : 'hover:bg-mist/70'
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
                      {thread.lastMessage}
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
            'flex flex-col overflow-hidden',
            inspectorOpen ? 'lg:col-span-6' : 'lg:col-span-9'
          )}
        >
          {/* Cabecera del Chat + Switch Individual de Handoff */}
          <div className="px-4 py-3 border-b border-edge bg-surface flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-full bg-forest-800 text-mint-300 font-bold text-xs flex items-center justify-center shrink-0">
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
                <p className="text-[11px] text-ink-600">
                  {activeThread.handoffActive
                    ? 'Bot silenciado por 30 min · Atendiendo operador humano'
                    : 'Atención autónoma activa (Gemini 2.5 Flash + Reglas)'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <ToggleSwitch
                checked={!activeThread.handoffActive}
                disabled={togglingHandoff}
                onChange={handleToggleHandoff}
                tone={activeThread.handoffActive ? 'amber' : 'forest'}
                label={activeThread.handoffActive ? 'IA Pausada' : 'IA Activa'}
              />
              <IconButton
                size="sm"
                label={inspectorOpen ? 'Ocultar inspector BANT' : 'Mostrar inspector BANT'}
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
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-canvas/55">
            {threadMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-ink-400 space-y-1">
                <Bot className="h-7 w-7 text-forest-800/60" />
                <p className="text-xs font-medium text-ink-600">
                  Sin mensajes registrados en este hilo
                </p>
                <p className="text-[11px]">
                  Usa la barra inferior para simular un cliente o enviar un mensaje.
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
                        <Headset className="h-3 w-3 text-amber-600" />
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
                        'max-w-[84%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line shadow-xs border',
                        isCustomer
                          ? 'bg-surface border-edge text-ink-900 rounded-tl-sm'
                          : isHuman
                          ? 'bg-amber-500/15 border-amber-600/30 text-ink-900 rounded-tr-sm'
                          : 'bg-forest-800 border-forest-700 text-[#F4FAF8] rounded-tr-sm'
                      )}
                    >
                      {msg.text}

                      {/* Telemetría técnica visible solo en Modo Auditoría */}
                      {auditMode && (msg.intent || msg.agentUsed) && (
                        <div className="mt-2 pt-2 border-t border-white/15 flex flex-wrap gap-1.5">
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

          {/* Consola Inferior de Envío Dual Anclada */}
          <form
            onSubmit={handleSendMessage}
            className="p-3 border-t border-edge bg-surface space-y-2 shrink-0"
          >
            <div className="flex items-center justify-between gap-2">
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

            <div className="flex items-center gap-2">
              <Input
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                placeholder={
                  senderMode === 'HUMAN_AGENT'
                    ? `Escribir respuesta oficial a ${activeThread.customerName}...`
                    : `Simular mensaje entrante de ${activeThread.customerName}...`
                }
              />
              <Button
                type="submit"
                variant={senderMode === 'HUMAN_AGENT' ? 'primary' : 'dark'}
                isLoading={sending}
                leftIcon={<Send className="h-3.5 w-3.5" />}
              >
                Enviar
              </Button>
            </div>
          </form>
        </SurfaceCard>

        {/* COLUMNA 3: Inspector Contextual BANT & Resumen Ejecutivo (3/12) */}
        {inspectorOpen && (
          <SurfaceCard
            padding="md"
            className="lg:col-span-3 flex flex-col justify-between overflow-y-auto space-y-4"
          >
            <div className="space-y-4">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-wider text-ink-400">
                  Calificación Comercial
                </p>
                <div className="flex items-center justify-between mt-1.5">
                  <span className="text-2xl font-bold font-mono tabular-nums text-ink-900">
                    {activeThread.leadScore ?? 50}
                    <span className="text-xs font-normal text-ink-400">/100</span>
                  </span>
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
                </div>

                {/* Barra de progreso BANT */}
                <div className="w-full h-2 rounded-full bg-mist mt-2 overflow-hidden border border-edge">
                  <div
                    className="h-full bg-forest-800 transition-all duration-300"
                    style={{ width: `${Math.min(100, activeThread.leadScore ?? 50)}%` }}
                  />
                </div>
              </div>

              {/* Resumen Ejecutivo Agente 3 */}
              <div className="p-3 rounded-xl bg-mist/80 border border-edge space-y-1.5">
                <p className="text-[11px] font-bold text-ink-900 flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 text-forest-800" />
                  Resumen Ejecutivo (Agente 3)
                </p>
                <p className="text-xs text-ink-600 leading-relaxed">
                  {activeThread.handoffSummary ||
                    activeThread.bantReason ||
                    'Prospecto en etapa de exploración de servicios y disponibilidad horaria.'}
                </p>
              </div>

              {/* Estado de Control Handoff */}
              <div className="p-3 rounded-xl bg-mist/50 border border-edge space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-ink-600">Estado del canal:</span>
                  <Badge tone={activeThread.handoffActive ? 'warning' : 'success'} dot>
                    {activeThread.handoffActive ? 'Human Handoff' : 'Bot Autónomo'}
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-ink-600">Mensajes en hilo:</span>
                  <span className="font-mono font-semibold text-ink-900">
                    {threadMessages.length}
                  </span>
                </div>
              </div>
            </div>

            {activeThread.handoffActive && (
              <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-600/30 space-y-2">
                <p className="text-[11px] font-semibold text-amber-900 flex items-center gap-1.5">
                  <ShieldAlert className="h-3.5 w-3.5" />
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