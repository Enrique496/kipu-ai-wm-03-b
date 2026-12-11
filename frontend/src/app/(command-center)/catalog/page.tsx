'use client';

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Coins,
  Download,
  Plus,
  Save,
  SlidersHorizontal,
  Trash2,
  Users,
} from 'lucide-react';
import { useDashboard } from '@/context/DashboardContext';
import { Badge, Button, Input, SurfaceCard } from '@/components/ui';
import { ServiceItem } from '@/lib/types';

export default function CatalogConfigPage() {
  const { snapshot, loading, saveConfig } = useDashboard();

  const [businessName, setBusinessName] = useState('');
  const [openHour, setOpenHour] = useState('09:00');
  const [closeHour, setCloseHour] = useState('20:00');
  const [greeting, setGreeting] = useState('');
  const [draftServices, setDraftServices] = useState<ServiceItem[]>([]);

  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('40');
  const [newDuration, setNewDuration] = useState('45');
  const [newDescription, setNewDescription] = useState('');

  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!snapshot?.config) return;
    setBusinessName(snapshot.config.businessName);
    setOpenHour(snapshot.config.openHour);
    setCloseHour(snapshot.config.closeHour);
    setGreeting(snapshot.config.greeting);
    setDraftServices(snapshot.config.services);
  }, [snapshot?.activeVertical, snapshot?.config]);

  if (loading && !snapshot) {
    return (
      <SurfaceCard className="max-w-md mx-auto mt-16 text-center space-y-2">
        <Badge tone="forest" dot>
          CARGANDO CATÁLOGO
        </Badge>
        <p className="text-xs text-ink-600">Sincronizando configuración del negocio...</p>
      </SurfaceCard>
    );
  }

  if (!snapshot) return null;

  const { config } = snapshot;

  const handleAddService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const item: ServiceItem = {
      id: `srv-${Date.now().toString().slice(-5)}`,
      name: newName.trim(),
      price: Math.max(0, Number(newPrice) || 0),
      durationMinutes: Math.max(10, Number(newDuration) || 30),
      description:
        newDescription.trim() ||
        'Servicio configurado desde el panel administrativo KIPU AI.',
    };

    setDraftServices((prev) => [...prev, item]);
    setNewName('');
    setNewDescription('');
    setSaveFeedback(null);
  };

  const handleUpdateServiceField = (
    id: string,
    field: keyof ServiceItem,
    value: string | number
  ) => {
    setDraftServices((prev) =>
      prev.map((srv) => (srv.id === id ? { ...srv, [field]: value } : srv))
    );
    setSaveFeedback(null);
  };

  const handleRemoveService = (id: string) => {
    if (draftServices.length <= 1) return;
    setDraftServices((prev) => prev.filter((srv) => srv.id !== id));
    setSaveFeedback(null);
  };

  const handlePersistToDatabase = async () => {
    setSaving(true);
    setSaveFeedback(null);
    try {
      await saveConfig({
        businessName: businessName.trim() || config.businessName,
        openHour,
        closeHour,
        greeting: greeting.trim() || config.greeting,
        services: draftServices,
      });
      setSaveFeedback('Cambios guardados en Supabase y activos en WhatsApp.');
    } catch (err) {
      setSaveFeedback(
        err instanceof Error ? err.message : 'Error al guardar la configuración.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadJson = () => {
    const payload = {
      ...config,
      businessName,
      openHour,
      closeHour,
      greeting,
      services: draftServices,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${config.id}-backup.json`;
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
              {config.id.toUpperCase()}
            </Badge>
            <Badge tone="neutral" mono>
              {config.mode}
            </Badge>
          </div>
          <h1 className="text-xl font-bold text-ink-900 tracking-tight">
            Catálogo de Servicios & Reglas Operativas
          </h1>
          <p className="text-xs text-ink-600">
            Edita tus tarifas en Soles ({config.currency}), horarios y mensaje de bienvenida. Los cambios impactan al bot al instante.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Download className="h-3.5 w-3.5" />}
            onClick={handleDownloadJson}
          >
            Respaldo JSON
          </Button>
          <Button
            variant="primary"
            size="sm"
            isLoading={saving}
            leftIcon={<Save className="h-3.5 w-3.5 text-mint-300" />}
            onClick={handlePersistToDatabase}
          >
            Guardar Cambios en Vivo
          </Button>
        </div>
      </div>

      {saveFeedback && (
        <div className="p-3 rounded-xl bg-forest-100 border border-forest-800/25 text-xs font-medium text-forest-900 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-forest-800 shrink-0" />
          <span>{saveFeedback}</span>
        </div>
      )}

      {/* Parámetros Generales del Negocio */}
      <SurfaceCard padding="md" className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-5">
          <Input
            label="Nombre comercial visible en WhatsApp"
            value={businessName}
            onChange={(e) => {
              setBusinessName(e.target.value);
              setSaveFeedback(null);
            }}
          />
        </div>
        <div className="md:col-span-2">
          <Input
            label="Apertura"
            type="time"
            value={openHour}
            onChange={(e) => {
              setOpenHour(e.target.value);
              setSaveFeedback(null);
            }}
          />
        </div>
        <div className="md:col-span-2">
          <Input
            label="Cierre"
            type="time"
            value={closeHour}
            onChange={(e) => {
              setCloseHour(e.target.value);
              setSaveFeedback(null);
            }}
          />
        </div>
        <div className="md:col-span-3 flex items-end">
          <div className="w-full p-2.5 rounded-xl bg-mist border border-edge text-xs text-ink-600">
            Intervalo de agenda:{' '}
            <strong className="font-mono text-ink-900">
              {config.slotIntervalMinutes} min
            </strong>
          </div>
        </div>
        <div className="md:col-span-12">
          <Input
            label="Saludo inicial automático (GREETING)"
            value={greeting}
            onChange={(e) => {
              setGreeting(e.target.value);
              setSaveFeedback(null);
            }}
          />
        </div>
      </SurfaceCard>

      {/* Recursos / Especialistas Activos */}
      <SurfaceCard padding="md" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-ink-900 flex items-center gap-2">
            <Users className="h-4 w-4 text-forest-800" />
            <span>
              {config.mode === 'DAILY_CAPACITY'
                ? 'Salidas y Cupos Configurados'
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

      {/* Editor de Servicios + Formulario Nuevo Servicio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 space-y-3">
          {draftServices.map((srv) => (
            <SurfaceCard key={srv.id} padding="sm" className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                <div className="sm:col-span-6">
                  <Input
                    value={srv.name}
                    onChange={(e) =>
                      handleUpdateServiceField(srv.id, 'name', e.target.value)
                    }
                    placeholder="Nombre del servicio"
                  />
                </div>
                <div className="sm:col-span-3">
                  <Input
                    type="number"
                    min={0}
                    step="0.5"
                    leftAddon={<Coins className="h-3.5 w-3.5" />}
                    value={String(srv.price)}
                    onChange={(e) =>
                      handleUpdateServiceField(
                        srv.id,
                        'price',
                        Math.max(0, Number(e.target.value) || 0)
                      )
                    }
                  />
                </div>
                <div className="sm:col-span-2">
                  <Input
                    type="number"
                    min={10}
                    step={5}
                    leftAddon={<Clock className="h-3.5 w-3.5" />}
                    value={String(srv.durationMinutes)}
                    onChange={(e) =>
                      handleUpdateServiceField(
                        srv.id,
                        'durationMinutes',
                        Math.max(10, Number(e.target.value) || 30)
                      )
                    }
                  />
                </div>
                <div className="sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    disabled={draftServices.length <= 1}
                    onClick={() => handleRemoveService(srv.id)}
                    title="Eliminar servicio"
                    className="p-2 rounded-lg text-ink-400 hover:text-rose-600 hover:bg-rose-500/10 disabled:opacity-30 transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <Input
                value={srv.description}
                onChange={(e) =>
                  handleUpdateServiceField(srv.id, 'description', e.target.value)
                }
                placeholder="Descripción breve para el catálogo de WhatsApp..."
              />
            </SurfaceCard>
          ))}
        </div>

        {/* Formulario Añadir Nuevo Servicio */}
        <SurfaceCard padding="md" className="lg:col-span-4 space-y-3">
          <h2 className="text-sm font-bold text-ink-900 flex items-center gap-1.5">
            <SlidersHorizontal className="h-4 w-4 text-forest-800" />
            <span>Agregar Servicio</span>
          </h2>
          <p className="text-xs text-ink-400">
            Añade un servicio a la lista y luego pulsa <strong>Guardar Cambios en Vivo</strong>.
          </p>

          <form onSubmit={handleAddService} className="space-y-3">
            <Input
              label="Nombre del servicio"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ej. Corte + Mascarilla Carbón"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <Input
                label={`Tarifa (${config.currency})`}
                type="number"
                min={0}
                step="0.5"
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
              />
              <Input
                label="Duración (min)"
                type="number"
                min={10}
                step={5}
                value={newDuration}
                onChange={(e) => setNewDuration(e.target.value)}
              />
            </div>
            <Input
              label="Descripción corta"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Incluye lavado y perfilado..."
            />
            <Button
              type="submit"
              variant="outline"
              size="sm"
              className="w-full"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
            >
              Añadir a la Lista
            </Button>
          </form>
        </SurfaceCard>
      </div>
    </div>
  );
}