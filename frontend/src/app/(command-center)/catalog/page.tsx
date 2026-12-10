'use client';

import React, { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Coins,
  Copy,
  Download,
  Plus,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { useDashboard } from '@/context/DashboardContext';
import { Badge, Button, Input, SurfaceCard } from '@/components/ui';
import { ServiceItem } from '@/lib/types';

export default function CatalogConfigPage() {
  const { snapshot, loading } = useDashboard();
  const [draftServices, setDraftServices] = useState<ServiceItem[]>([]);
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('40');
  const [newDuration, setNewDuration] = useState('45');
  const [copiedJson, setCopiedJson] = useState(false);

  useEffect(() => {
    if (snapshot?.config.services) {
      setDraftServices(snapshot.config.services);
    }
  }, [snapshot?.activeVertical, snapshot?.config.services]);

  if (loading && !snapshot) {
    return (
      <SurfaceCard className="max-w-md mx-auto mt-16 text-center space-y-2">
        <Badge tone="forest" dot>
          CARGANDO CATÁLOGO
        </Badge>
        <p className="text-xs text-ink-600">Leyendo reglas Config-Driven...</p>
      </SurfaceCard>
    );
  }

  if (!snapshot) return null;

  const { config } = snapshot;

  const handleAddDraftService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const item: ServiceItem = {
      id: `srv-${Date.now().toString().slice(-4)}`,
      name: newName.trim(),
      price: Math.max(0, Number(newPrice) || 0),
      durationMinutes: Math.max(10, Number(newDuration) || 30),
      description: 'Servicio configurado desde el panel administrativo KIPU AI.',
    };

    setDraftServices((prev) => [...prev, item]);
    setNewName('');
  };

  const exportedConfig = {
    ...config,
    services: draftServices,
  };

  const handleCopyJson = () => {
    navigator.clipboard.writeText(JSON.stringify(exportedConfig, null, 2));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2000);
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(exportedConfig, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${config.id}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge tone="forest" mono>
              CONFIG-DRIVEN JSONB
            </Badge>
            <Badge tone="neutral" mono>
              {config.mode}
            </Badge>
          </div>
          <h1 className="text-xl font-bold text-ink-900 tracking-tight">
            Catálogo de Servicios & Reglas Operativas
          </h1>
          <p className="text-xs text-ink-600">
            {config.businessName} · Horario base {config.openHour} – {config.closeHour} (intervalos de {config.slotIntervalMinutes} min)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={
              copiedJson ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )
            }
            onClick={handleCopyJson}
          >
            {copiedJson ? 'JSON Copiado' : 'Copiar JSON'}
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Download className="h-3.5 w-3.5" />}
            onClick={handleDownloadJson}
          >
            Descargar {config.id}.json
          </Button>
        </div>
      </div>

      {/* Recursos / Especialistas Activos */}
      <SurfaceCard padding="md" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-ink-900 flex items-center gap-2">
            <Users className="h-4 w-4 text-forest-800" />
            <span>
              {config.mode === 'DAILY_CAPACITY'
                ? 'Salidas y Paquetes Configurados'
                : 'Especialistas / Estaciones Asignadas'}
            </span>
          </h2>
          <Badge tone="forest" mono>
            {config.resources.length} activos
          </Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {config.resources.map((res) => (
            <div
              key={res.id}
              className="p-3 rounded-xl bg-mist/75 border border-edge flex items-center gap-3"
            >
              <div className="h-9 w-9 rounded-xl bg-forest-800 text-mint-300 font-bold text-xs flex items-center justify-center shrink-0">
                {res.avatar}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-ink-900 truncate">{res.name}</p>
                <p className="text-[11px] text-ink-600 truncate">{res.role}</p>
                {res.dailyCapacity && (
                  <span className="font-mono text-[10px] text-forest-800">
                    Aforo: {res.dailyCapacity} cupos · Salida {res.departureTime}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </SurfaceCard>

      {/* Catálogo de Servicios + Constructor Rápido */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 space-y-3">
          {draftServices.map((srv) => (
            <SurfaceCard
              key={srv.id}
              padding="sm"
              className="flex flex-wrap items-center justify-between gap-3"
            >
              <div className="min-w-0 max-w-xl">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-ink-900">{srv.name}</span>
                  <Badge tone="neutral" mono>
                    {srv.id}
                  </Badge>
                </div>
                <p className="text-xs text-ink-600 mt-0.5">{srv.description}</p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <Badge tone="neutral" mono>
                  <Clock className="h-3 w-3" /> {srv.durationMinutes} min
                </Badge>
                <Badge tone="forest" mono>
                  <Coins className="h-3 w-3" /> {config.currency} {srv.price.toFixed(2)}
                </Badge>
              </div>
            </SurfaceCard>
          ))}
        </div>

        {/* Simulador de Nuevo Ítem */}
        <SurfaceCard padding="md" className="lg:col-span-4 space-y-3">
          <h2 className="text-sm font-bold text-ink-900 flex items-center gap-1.5">
            <SlidersHorizontal className="h-4 w-4 text-forest-800" />
            <span>Añadir Ítem al Esquema</span>
          </h2>
          <p className="text-xs text-ink-400">
            Previsualiza cómo se estructura un nuevo servicio antes de guardarlo en Supabase.
          </p>

          <form onSubmit={handleAddDraftService} className="space-y-3">
            <Input
              label="Nombre del servicio"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ej. Corte + Mascarilla Carbón"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <Input
                label={`Tarifa (${config.currency})`}
                type="number"
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
              />
              <Input
                label="Duración (min)"
                type="number"
                value={newDuration}
                onChange={(e) => setNewDuration(e.target.value)}
              />
            </div>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              className="w-full"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
            >
              Agregar a Previsualización
            </Button>
          </form>
        </SurfaceCard>
      </div>
    </div>
  );
}