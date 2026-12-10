'use client';

import React, { useMemo } from 'react';
import {
  CheckCircle2,
  Clock,
  QrCode,
  Radio,
  ShieldCheck,
  Webhook,
} from 'lucide-react';
import { useDashboard } from '@/context/DashboardContext';
import { Badge, Button, SurfaceCard } from '@/components/ui';

export default function ChannelsGatewayPage() {
  const { snapshot, sseConnected, setQrModalOpen } = useDashboard();

  const windowTracker = useMemo(() => {
    if (!snapshot) return [];
    const lastCustomerMsg = new Map<string, { name: string; timestamp: string }>();

    for (const msg of snapshot.messages || []) {
      if (msg.sender === 'CUSTOMER' && msg.verticalId === snapshot.activeVertical) {
        lastCustomerMsg.set(msg.customerPhone, {
          name: msg.customerName,
          timestamp: msg.timestamp,
        });
      }
    }

    const now = Date.now();
    return Array.from(lastCustomerMsg.entries()).map(([phone, info]) => {
      const elapsedHours = (now - new Date(info.timestamp).getTime()) / (1000 * 60 * 60);
      const remainingHours = Math.max(0, 24 - elapsedHours);
      return {
        phone,
        name: info.name,
        isOpen: remainingHours > 0,
        remainingHours: remainingHours.toFixed(1),
      };
    });
  }, [snapshot]);

  if (!snapshot) return null;

  const isCloudApi = snapshot.whatsappDriver === 'CLOUD_API';

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge tone="success" dot>
              {isCloudApi ? 'META CLOUD API v21.0' : 'EVOLUTION API QR'}
            </Badge>
            <Badge tone="neutral" mono>
              Webhook HTTPS
            </Badge>
          </div>
          <h1 className="text-xl font-bold text-ink-900 tracking-tight">
            Pasarela Omnicanal, QR & Políticas Meta 24h
          </h1>
          <p className="text-xs text-ink-600">
            Gestión de drivers de mensajería, ventana de sesión gratuita y cumplimiento Ley N° 29733.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          leftIcon={<QrCode className="h-4 w-4 text-mint-300" />}
          onClick={() => setQrModalOpen(true)}
        >
          Abrir Visor QR / Diagnóstico Webhook
        </Button>
      </div>

      {/* Tarjetas de Estado de Pasarela */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SurfaceCard variant="hero" padding="md" className="space-y-2">
          <Badge tone="darkMint" dot>
            <Radio className="h-3 w-3" /> DRIVER ACTIVO
          </Badge>
          <h2 className="text-lg font-bold text-white">
            {isCloudApi ? 'WhatsApp Cloud API Oficial' : 'Puente QR Evolution API v2'}
          </h2>
          <p className="text-xs text-emerald-100/75">
            {isCloudApi
              ? 'Conectado directamente a Meta Graph API con verificación de firma y deduplicación wamid.'
              : 'Vinculación instantánea mediante escaneo QR sin espera de verificación empresarial.'}
          </p>
        </SurfaceCard>

        <SurfaceCard padding="md" className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-ink-900">
            <Webhook className="h-4 w-4 text-forest-800" />
            <span>Endpoint Webhook & Stream</span>
          </div>
          <p className="font-mono text-[11px] px-2.5 py-1.5 rounded-lg bg-mist border border-edge text-ink-900 truncate">
            POST /api/webhooks/whatsapp
          </p>
          <div className="flex items-center gap-2 pt-1">
            <Badge tone={sseConnected ? 'success' : 'warning'} dot>
              {sseConnected ? 'SSE Conectado' : 'SSE Reconectando'}
            </Badge>
            <Badge tone="forest">Idempotencia wamid</Badge>
          </div>
        </SurfaceCard>

        <SurfaceCard padding="md" className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-ink-900">
            <ShieldCheck className="h-4 w-4 text-forest-800" />
            <span>Gobernanza & Ley N° 29733</span>
          </div>
          <p className="text-xs text-ink-600 leading-relaxed">
            Interceptor determinista activo para comando <strong>&ldquo;BAJA&rdquo;</strong> o <strong>&ldquo;STOP&rdquo;</strong> y encapsulado XML anti-inyección en prompts.
          </p>
          <Badge tone="success">
            <CheckCircle2 className="h-3 w-3" /> Guardrails Activos
          </Badge>
        </SurfaceCard>
      </div>

      {/* Control de Ventana de 24 Horas de Meta */}
      <SurfaceCard padding="md" className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-ink-900 flex items-center gap-2">
              <Clock className="h-4 w-4 text-forest-800" />
              <span>Monitor de Ventana de Atención Meta (24 Horas)</span>
            </h2>
            <p className="text-xs text-ink-400">
              Dentro de las 24h el envío es libre; fuera de ventana requiere plantilla oficial Utility/Marketing.
            </p>
          </div>
          <Badge tone="forest" mono>
            {windowTracker.length} sesiones
          </Badge>
        </div>

        {windowTracker.length === 0 ? (
          <div className="py-8 text-center rounded-xl bg-mist/60 border border-dashed border-edge text-xs text-ink-400">
            Sin sesiones entrantes registradas en este rubro todavía.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {windowTracker.map((item) => (
              <div
                key={item.phone}
                className="p-3 rounded-xl bg-mist/75 border border-edge flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-ink-900 truncate">{item.name}</p>
                  <p className="font-mono text-[10px] text-ink-400">+{item.phone}</p>
                </div>
                {item.isOpen ? (
                  <Badge tone="success" mono>
                    Abierta · {item.remainingHours}h
                  </Badge>
                ) : (
                  <Badge tone="warning">Requiere Plantilla</Badge>
                )}
              </div>
            ))}
          </div>
        )}
      </SurfaceCard>
    </div>
  );
}