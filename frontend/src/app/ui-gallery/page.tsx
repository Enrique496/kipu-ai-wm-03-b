'use client';

import React, { useState } from 'react';
import {
  ArrowUpRight,
  Bot,
  CalendarCheck2,
  CheckCircle2,
  Download,
  Flame,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Send,
  Sparkles,
} from 'lucide-react';
import {
  Badge,
  Button,
  IconButton,
  Input,
  SegmentedControl,
  SurfaceCard,
  ToggleSwitch,
} from '@/components/ui';

export default function UiGalleryPage() {
  const [period, setPeriod] = useState<'today' | 'week' | 'month'>('today');
  const [inboxFilter, setInboxFilter] = useState<'all' | 'handoff' | 'hot'>('all');
  const [botActive, setBotActive] = useState(true);
  const [auditMode, setAuditMode] = useState(false);
  const [copilotQuery, setCopilotQuery] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastAction, setLastAction] = useState<string>(
    'Haz clic en cualquier botón, selector o switch para probar la interacción.'
  );

  const triggerFeedback = (message: string) => {
    setLastAction(message);
  };

  const handleDemoSync = () => {
    setIsSyncing(true);
    setLastAction('Sincronizando con backend WM-03-B...');
    setTimeout(() => {
      setIsSyncing(false);
      setLastAction('Sincronización completada correctamente (HTTP 200 OK).');
    }, 1500);
  };

  return (
    <main className="min-h-screen bg-canvas p-6 md:p-10">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Cabecera de la Galería */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-edge pb-5">
          <div>
            <Badge tone="forest" dot>
              KIPU AI • DESIGN SYSTEM v1.0
            </Badge>
            <h1 className="text-2xl font-bold text-ink-900 tracking-tight mt-2">
              Galería de Interacción Reciclable
            </h1>
            <p className="text-xs text-ink-600 mt-1">
              Componentes base de WM-03-B bajo paleta Botanical Forest & Luminous Mint.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={() => triggerFeedback('Acción disparada: Exportar Reporte CSV/PDF')}
            >
              Exportar Reporte
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => triggerFeedback('Acción disparada: Abrir modal de Nueva Reserva')}
            >
              Nueva Reserva
            </Button>
          </div>
        </div>

        {/* Barra de verificación interactiva */}
        <div className="bg-forest-100 border border-forest-800/20 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-forest-900">
            <CheckCircle2 className="h-4 w-4 text-forest-800 shrink-0" />
            <span>{lastAction}</span>
          </div>
          <Badge tone="forest" mono>
            INTERACTIVE TEST
          </Badge>
        </div>

        {/* Fila 1: Botones e IconButtons */}
        <SurfaceCard>
          <h2 className="text-sm font-bold text-ink-900">1. Botones y Disparadores de Acción</h2>
          <p className="text-xs text-ink-400 mt-0.5 mb-4">
            Haz clic en cada botón para comprobar el estado activo y el disparador de carga bajo demanda.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              leftIcon={<CalendarCheck2 className="h-4 w-4" />}
              onClick={() => triggerFeedback('Cita BK-979 confirmada en la grilla.')}
            >
              Confirmar Cita BK-979
            </Button>
            <Button
              variant="dark"
              leftIcon={<QrCode className="h-4 w-4 text-mint-400" />}
              onClick={() => triggerFeedback('Abriendo modal de conexión WhatsApp QR...')}
            >
              Conectar WhatsApp QR
            </Button>
            <Button
              variant="secondary"
              onClick={() => triggerFeedback('Navegando a /schedule (Agenda Completa).')}
            >
              Ver Agenda Completa
            </Button>
            <Button
              variant="outline"
              rightIcon={<ArrowUpRight className="h-3.5 w-3.5" />}
              onClick={() => triggerFeedback('Abriendo ficha sincronizada en CRM externo.')}
            >
              Abrir CRM
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => triggerFeedback('Operación cancelada por el usuario.')}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => triggerFeedback('Turno anulado y bloque liberado.')}
            >
              Anular Turno
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={isSyncing}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={handleDemoSync}
            >
              {isSyncing ? 'Sincronizando...' : 'Probar Sincronización'}
            </Button>
          </div>

          <div className="mt-4 pt-4 border-t border-edge flex flex-wrap items-center gap-3">
            <span className="text-xs text-ink-600 font-medium mr-2">IconButtons:</span>
            <IconButton
              label="Buscar conversación"
              onClick={() => triggerFeedback('IconButton: Búsqueda rápida activada.')}
            >
              <Search className="h-4 w-4" />
            </IconButton>
            <IconButton
              label="Alertas activas"
              hasDot
              onClick={() => triggerFeedback('IconButton: Mostrando 2 alertas de Handoff.')}
            >
              <Bot className="h-4 w-4" />
            </IconButton>
            <IconButton
              variant="primary"
              label="Nueva acción rápida"
              onClick={() => triggerFeedback('IconButton Primario: Crear nuevo registro.')}
            >
              <Plus className="h-4 w-4" />
            </IconButton>
          </div>
        </SurfaceCard>

        {/* Fila 2: Controles Segmentados, Switches y Badges */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SurfaceCard>
            <h2 className="text-sm font-bold text-ink-900">2. Selectores Segmentados & Switches</h2>
            <p className="text-xs text-ink-400 mt-0.5 mb-4">
              Controles reutilizables para filtros temporales, bandejas y control de Human Handoff.
            </p>

            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <SegmentedControl
                  value={period}
                  onChange={(val) => {
                    setPeriod(val);
                    triggerFeedback(`Periodo seleccionado: ${val.toUpperCase()}`);
                  }}
                  options={[
                    { id: 'today', label: 'Hoy' },
                    { id: 'week', label: '7 Días' },
                    { id: 'month', label: 'Mes' },
                  ]}
                />

                <SegmentedControl
                  variant="mist"
                  value={inboxFilter}
                  onChange={(val) => {
                    setInboxFilter(val);
                    triggerFeedback(`Filtro de bandeja activo: ${val.toUpperCase()}`);
                  }}
                  options={[
                    { id: 'all', label: 'Todos', badge: 12 },
                    { id: 'handoff', label: 'Handoff', badge: 2 },
                    { id: 'hot', label: 'Calientes', badge: 4 },
                  ]}
                />
              </div>

              <div className="pt-3 border-t border-edge flex flex-wrap gap-6">
                <ToggleSwitch
                  checked={botActive}
                  onChange={(next) => {
                    setBotActive(next);
                    triggerFeedback(
                      next
                        ? 'Bot IA reactivado para este cliente.'
                        : 'Human Handoff activado: IA pausada por 30 min.'
                    );
                  }}
                  label={botActive ? 'IA Autónoma Activa' : 'Pausado (Human Handoff)'}
                  description="Control individual por número de cliente"
                  tone={botActive ? 'forest' : 'amber'}
                />
                <ToggleSwitch
                  checked={auditMode}
                  onChange={(next) => {
                    setAuditMode(next);
                    triggerFeedback(
                      next ? 'Modo Auditoría visible.' : 'Modo Auditoría oculto.'
                    );
                  }}
                  label="Modo Auditoría Enjambre"
                  description="Muestra Agentes 0–3 y tokens"
                />
              </div>
            </div>
          </SurfaceCard>

          <SurfaceCard>
            <h2 className="text-sm font-bold text-ink-900">3. Badges Semánticos (BANT, SSE y Agentes)</h2>
            <p className="text-xs text-ink-400 mt-0.5 mb-4">
              Etiquetas estandarizadas para lectura rápida sin ruido visual.
            </p>

            <div className="flex flex-wrap gap-2">
              <Badge tone="success" dot>
                SSE Real-Time
              </Badge>
              <Badge tone="forest" mono>
                S/ 840.00
              </Badge>
              <Badge tone="mint" mono>
                88% IA
              </Badge>
              <Badge tone="warning" dot>
                HANDOFF ACTIVO
              </Badge>
              <Badge tone="hot" mono>
                <Flame className="h-3 w-3" /> CALIENTE 98/100
              </Badge>
              <Badge tone="cold" mono>
                FRÍO 28/100
              </Badge>
              <Badge tone="neutral" mono>
                AGENTE-1 RESERVAS
              </Badge>
            </div>

            <div className="mt-4 pt-4 border-t border-edge grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Precio del servicio"
                leftAddon={<span className="font-mono font-semibold">S/</span>}
                defaultValue="45.00"
              />
              <Input
                label="Buscar cliente"
                leftAddon={<Search className="h-3.5 w-3.5" />}
                placeholder="Ej. Enrique o +51 958..."
              />
            </div>
          </SurfaceCard>
        </div>

        {/* Fila 3: Contraste Focal en Tarjeta Hero Oscura */}
        <SurfaceCard variant="hero" padding="lg">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-xl">
              <Badge tone="darkMint" dot>
                <Sparkles className="h-3 w-3" /> COPILOTO KIPU AI • AGENTE 3 BANT
              </Badge>
              <h2 className="text-lg font-bold text-white">
                Contraste Focal sobre Superficie Forest-950
              </h2>
              <p className="text-xs text-emerald-100/75 leading-relaxed">
                Enrique (98/100) confirmó turno BK-979 con Don Piero a las 19:00. Quedan 3 bloques disponibles antes del cierre; el botón menta concentra la acción principal en tarjetas oscuras.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
              <div className="w-full sm:w-64">
                <Input
                  tone="dark"
                  value={copilotQuery}
                  onChange={(e) => setCopilotQuery(e.target.value)}
                  placeholder="Preguntar al copiloto IA..."
                  rightAddon={<Send className="h-3.5 w-3.5 text-mint-400" />}
                />
              </div>
              <Button
                variant="mint"
                size="md"
                pill
                onClick={() =>
                  triggerFeedback(
                    copilotQuery.trim()
                      ? `Consulta enviada al Copiloto: "${copilotQuery}"`
                      : 'Filtrando leads con puntaje BANT >= 70...'
                  )
                }
              >
                Revisar Leads Calientes
              </Button>
            </div>
          </div>
        </SurfaceCard>
      </div>
    </main>
  );
}