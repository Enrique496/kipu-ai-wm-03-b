'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  Plus,
  Save,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useDashboard } from '@/context/DashboardContext';
import { Badge, Button, Input, SurfaceCard } from '@/components/ui';
import { ServiceItem, VerticalConfig } from '@/lib/types';

const VERTICAL_LABELS: Record<string, string> = {
  barberia: 'Barbería',
  'salon-belleza': 'Salón & Spa',
  turismo: 'Turismo',
};

export default function CatalogConfigPage() {
  const { isSuperAdmin } = useAuth();
  const { snapshot, loading, saveConfig } = useDashboard();

  const [businessName, setBusinessName] = useState('');
  const [openHour, setOpenHour] = useState('09:00');
  const [closeHour, setCloseHour] = useState('20:00');
  const [greeting, setGreeting] = useState('');
  const [draftServices, setDraftServices] = useState<ServiceItem[]>([]);
  const [draftResources, setDraftResources] = useState<
    VerticalConfig['resources']
  >([]);

  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('40');
  const [newDuration, setNewDuration] = useState('45');
  const [newDescription, setNewDescription] = useState('');

  const [addingResource, setAddingResource] = useState(false);
  const [newResName, setNewResName] = useState('');
  const [newResRole, setNewResRole] = useState('');

  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!snapshot?.config) return;
    setBusinessName(snapshot.config.businessName);
    setOpenHour(snapshot.config.openHour);
    setCloseHour(snapshot.config.closeHour);
    setGreeting(snapshot.config.greeting);
    setDraftServices(snapshot.config.services);
    setDraftResources(snapshot.config.resources);
    setHasUnsavedChanges(false);
  }, [snapshot?.activeVertical, snapshot?.config]);

  if (loading && !snapshot) {
    return (
      <SurfaceCard className="max-w-md mx-auto mt-16 text-center space-y-2">
        <Badge tone="forest" dot>
          CARGANDO CATÁLOGO
        </Badge>
        <p className="text-xs text-ink-600">
          Sincronizando configuración del negocio...
        </p>
      </SurfaceCard>
    );
  }

  if (!snapshot) return null;

  const { config } = snapshot;
  const isDailyCapacity = config.mode === 'DAILY_CAPACITY';
  const markDirty = () => {
    setHasUnsavedChanges(true);
    setSaveFeedback(null);
  };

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
        'Servicio disponible para agendamiento automático por WhatsApp.',
    };

    setDraftServices((prev) => [...prev, item]);
    setNewName('');
    setNewDescription('');
    markDirty();
  };

  const handleUpdateServiceField = (
    id: string,
    field: keyof ServiceItem,
    value: string | number
  ) => {
    setDraftServices((prev) =>
      prev.map((srv) => (srv.id === id ? { ...srv, [field]: value } : srv))
    );
    markDirty();
  };

  const handleRemoveService = (id: string) => {
    if (draftServices.length <= 1) return;
    setDraftServices((prev) => prev.filter((srv) => srv.id !== id));
    markDirty();
  };

  const handleAddResource = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newResName.trim();
    if (!cleanName) return;

    const initials = cleanName
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('');

    const nextItem = {
      id: `res-${Date.now().toString().slice(-5)}`,
      name: cleanName,
      role:
        newResRole.trim() ||
        (isDailyCapacity ? 'Salida programada' : 'Especialista'),
      avatar: initials || 'SP',
    };

    setDraftResources((prev) => [...prev, nextItem]);
    setNewResName('');
    setNewResRole('');
    setAddingResource(false);
    markDirty();
  };

  const handleRemoveResource = (id: string) => {
    if (draftResources.length <= 1) return;
    setDraftResources((prev) => prev.filter((r) => r.id !== id));
    markDirty();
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
        resources: draftResources,
      });
      setHasUnsavedChanges(false);
      setSaveFeedback({
        type: 'success',
        text: 'Cambios guardados y activos al instante en tu asistente de WhatsApp.',
      });
    } catch (err) {
      setSaveFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'No se pudo guardar la configuración.',
      });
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
      resources: draftResources,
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
    <div className="space-y-4">
      {/* Cabecera */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge tone="forest">
              {VERTICAL_LABELS[config.id] || config.id.toUpperCase()}
            </Badge>
            <Badge tone="neutral">
              {isDailyCapacity
                ? 'Control por cupos diarios'
                : 'Agenda por especialista'}
            </Badge>
            {hasUnsavedChanges && (
              <Badge tone="warning" dot>
                Cambios sin guardar
              </Badge>
            )}
          </div>
          <h1 className="text-xl font-bold text-ink-900 tracking-tight">
            {isSuperAdmin
              ? 'Catálogo de Servicios & Reglas Operativas'
              : 'Servicios, Precios y Horarios'}
          </h1>
          <p className="text-xs text-ink-600">
            Edita tus tarifas en Soles ({config.currency}), horario de atención y saludo de bienvenida. El bot aplica los cambios al instante.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={handleDownloadJson}
            >
              Respaldo JSON
            </Button>
          )}
          <Button
            variant="primary"
            size="sm"
            isLoading={saving}
            leftIcon={<Save className="h-3.5 w-3.5 text-mint-400" />}
            onClick={handlePersistToDatabase}
          >
            Guardar Cambios en Vivo
          </Button>
        </div>
      </div>

      {/* Feedback de guardado */}
      {saveFeedback && (
        <div
          className={
            saveFeedback.type === 'success'
              ? 'p-3 rounded-xl bg-forest-950 border border-forest-border text-xs font-medium text-[#F4F8F6] flex items-center gap-2 shadow-sm'
              : 'p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-medium text-rose-700 flex items-center gap-2'
          }
        >
          {saveFeedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-mint-400 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
          )}
          <span>{saveFeedback.text}</span>
        </div>
      )}

      {/* Parámetros Generales del Negocio */}
      <SurfaceCard padding="md" className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
        <div className="md:col-span-5">
          <Input
            label="Nombre comercial visible en WhatsApp"
            value={businessName}
            onChange={(e) => {
              setBusinessName(e.target.value);
              markDirty();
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
              markDirty();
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
              markDirty();
            }}
          />
        </div>
        <div className="md:col-span-3 flex items-end">
          <div className="w-full px-3 py-2.5 rounded-xl bg-mist border border-edge text-xs text-ink-600 flex items-center justify-between">
            <span>Bloque de agenda</span>
            <strong className="font-mono text-ink-900">
              {config.slotIntervalMinutes} min
            </strong>
          </div>
        </div>

        {/* Saludo multilínea completo sin recortes */}
        <div className="md:col-span-12 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="kipu-greeting"
              className="text-xs font-semibold text-ink-900"
            >
              Mensaje de bienvenida automático en WhatsApp
            </label>
            <span className="font-mono text-[10px] text-ink-400">
              Usa *texto* para negritas · {greeting.length} caracteres
            </span>
          </div>
          <textarea
            id="kipu-greeting"
            rows={3}
            value={greeting}
            onChange={(e) => {
              setGreeting(e.target.value);
              markDirty();
            }}
            placeholder="Ej. ¡Hola! Bienvenido a *Barbería Don Piero*..."
            className="w-full rounded-xl bg-mist/65 focus:bg-surface border border-edge focus:border-forest-800 focus:outline-none focus:ring-2 focus:ring-forest-800/15 px-3 py-2.5 text-xs text-ink-900 placeholder:text-ink-400 transition-all resize-y leading-relaxed"
          />
        </div>
      </SurfaceCard>

      {/* Especialistas / Estaciones Asignadas */}
      <SurfaceCard padding="md" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-ink-900 flex items-center gap-2">
              <Users className="h-4 w-4 text-forest-800" />
              <span>
                {isDailyCapacity
                  ? 'Salidas y Cupos Configurados'
                  : 'Especialistas / Sillones Activos'}
              </span>
            </h2>
            <Badge tone="forest" mono>
              {draftResources.length} activos
            </Badge>
          </div>

          {!isDailyCapacity && (
            <Button
              variant="outline"
              size="xs"
              leftIcon={<UserPlus className="h-3.5 w-3.5" />}
              onClick={() => setAddingResource((prev) => !prev)}
            >
              {addingResource ? 'Cancelar' : 'Agregar especialista'}
            </Button>
          )}
        </div>

        {addingResource && !isDailyCapacity && (
          <form
            onSubmit={handleAddResource}
            className="p-3 rounded-xl bg-mist/75 border border-edge grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
          >
            <div className="sm:col-span-5">
              <Input
                label="Nombre del especialista"
                required
                value={newResName}
                onChange={(e) => setNewResName(e.target.value)}
                placeholder="Ej. Carlos M."
              />
            </div>
            <div className="sm:col-span-5">
              <Input
                label="Especialidad"
                value={newResRole}
                onChange={(e) => setNewResRole(e.target.value)}
                placeholder="Ej. Fade & Barba Clásica"
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" variant="primary" size="sm" className="w-full">
                Añadir
              </Button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {draftResources.map((res) => (
            <div
              key={res.id}
              className="p-3 rounded-xl bg-mist/75 border border-edge flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-xl bg-forest-950 text-mint-400 border border-forest-border font-mono font-bold text-xs flex items-center justify-center shrink-0">
                  {res.avatar}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-ink-900 truncate">
                    {res.name}
                  </p>
                  <p className="text-[11px] text-ink-600 truncate">{res.role}</p>
                  {res.dailyCapacity && (
                    <span className="font-mono text-[10px] text-forest-800">
                      Aforo: {res.dailyCapacity} cupos · Salida {res.departureTime}
                    </span>
                  )}
                </div>
              </div>

              {!isDailyCapacity && draftResources.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemoveResource(res.id)}
                  title="Quitar especialista"
                  className="p-1.5 rounded-lg text-ink-400 hover:text-rose-600 hover:bg-rose-500/10 transition-colors shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </SurfaceCard>

      {/* Editor de Servicios + Formulario Nuevo Servicio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 space-y-3">
          {draftServices.map((srv) => (
            <SurfaceCard key={srv.id} padding="sm" className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                <div className="sm:col-span-5">
                  <Input
                    label="Servicio"
                    value={srv.name}
                    onChange={(e) =>
                      handleUpdateServiceField(srv.id, 'name', e.target.value)
                    }
                    placeholder="Nombre del servicio"
                  />
                </div>
                <div className="sm:col-span-3">
                  <Input
                    label={`Precio (${config.currency})`}
                    type="number"
                    min={0}
                    step="0.5"
                    leftAddon={
                      <span className="font-mono text-[11px] font-bold text-forest-800">
                        {config.currency}
                      </span>
                    }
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
                <div className="sm:col-span-3">
                  <Input
                    label="Duración (min)"
                    type="number"
                    min={10}
                    step={5}
                    leftAddon={<Clock className="h-3.5 w-3.5 text-ink-600" />}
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
                <div className="sm:col-span-1 flex justify-end pb-0.5">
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
                placeholder="Descripción breve que leerá el cliente en WhatsApp..."
              />
            </SurfaceCard>
          ))}
        </div>

        {/* Formulario Añadir Nuevo Servicio */}
        <SurfaceCard padding="md" accent="mint" className="lg:col-span-4 space-y-3">
          <h2 className="text-sm font-bold text-ink-900 flex items-center gap-1.5">
            <SlidersHorizontal className="h-4 w-4 text-forest-800" />
            <span>Agregar Servicio</span>
          </h2>
          <p className="text-xs text-ink-600">
            Añade un corte o paquete a la lista y luego pulsa{' '}
            <strong>Guardar Cambios en Vivo</strong>.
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
                leftAddon={
                  <span className="font-mono text-[11px] font-bold text-forest-800">
                    {config.currency}
                  </span>
                }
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