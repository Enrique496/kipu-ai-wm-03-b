'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, QrCode, Radio, RefreshCw, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useDashboard } from '@/context/DashboardContext';
import { fetchWhatsAppStatus } from '@/lib/api';
import { Badge, Button, IconButton, SurfaceCard } from '@/components/ui';

interface QrConnectionModalProps {
  open?: boolean;
  isOpen?: boolean;
  onClose?: () => void;
}

export function QrConnectionModal({
  open,
  isOpen,
  onClose,
}: QrConnectionModalProps = {}) {
  const { isSuperAdmin } = useAuth();
  const { snapshot, qrModalOpen, setQrModalOpen } = useDashboard();

  const modalVisible = open ?? isOpen ?? qrModalOpen;
  const handleClose = onClose ?? (() => setQrModalOpen(false));

  const [loading, setLoading] = useState(false);
  const [statusData, setStatusData] = useState<{
    driver: 'CLOUD_API' | 'EVOLUTION';
    connected: boolean;
    phoneNumberDisplay?: string;
    qrBase64?: string;
    detail?: string;
  } | null>(null);

  const loadStatus = useCallback(
    async (driver?: 'CLOUD_API' | 'EVOLUTION') => {
      setLoading(true);
      try {
        const res = await fetchWhatsAppStatus(driver);
        setStatusData(res);
      } catch {
        setStatusData(null);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (modalVisible) {
      loadStatus();
    }
  }, [modalVisible, loadStatus]);

  if (!modalVisible || !snapshot) return null;

  const activeDriver = statusData?.driver || snapshot.whatsappDriver;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-forest-950/60 backdrop-blur-xs"
        onClick={handleClose}
      />

      <SurfaceCard
        padding="lg"
        className="relative z-10 w-full max-w-md space-y-4 shadow-xl"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <Badge tone="forest" dot>
              PASARELA OMNICANAL
            </Badge>
            <h2 className="text-base font-bold text-ink-900 mt-1.5">
              Conexión WhatsApp · {snapshot.config.businessName}
            </h2>
          </div>
          <IconButton label="Cerrar modal" onClick={handleClose}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>

        <div className="p-3.5 rounded-xl bg-mist border border-edge space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-ink-600 flex items-center gap-1.5">
              <Radio className="h-3.5 w-3.5 text-forest-800" /> Driver activo:
            </span>
            <Badge tone="forest" mono>
              {activeDriver === 'CLOUD_API' ? 'Meta Cloud v21.0' : 'Evolution QR'}
            </Badge>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-ink-600">Estado de línea:</span>
            <Badge tone={statusData?.connected ? 'success' : 'warning'} dot>
              <CheckCircle2 className="h-3 w-3" />
              {statusData?.connected ? 'Operativo' : 'Pendiente de vinculación'}
            </Badge>
          </div>

          {statusData?.phoneNumberDisplay && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-ink-600">Número vinculado:</span>
              <span className="font-mono font-semibold text-ink-900">
                {statusData.phoneNumberDisplay}
              </span>
            </div>
          )}

          {statusData?.detail && (
            <p className="text-[11px] text-ink-600 pt-1 border-t border-edge">
              {statusData.detail}
            </p>
          )}
        </div>

        {statusData?.qrBase64 && (
          <div className="p-4 rounded-xl bg-white border border-edge flex flex-col items-center gap-2">
            <img
              src={statusData.qrBase64}
              alt="Código QR WhatsApp"
              className="w-48 h-48 object-contain"
            />
            <span className="text-[11px] text-ink-600">
              Escanea desde WhatsApp → Dispositivos vinculados
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          {isSuperAdmin ? (
            <div className="flex items-center gap-1.5">
              <Button
                variant={activeDriver === 'CLOUD_API' ? 'primary' : 'outline'}
                size="xs"
                onClick={() => loadStatus('CLOUD_API')}
              >
                Cloud API
              </Button>
              <Button
                variant={activeDriver === 'EVOLUTION' ? 'primary' : 'outline'}
                size="xs"
                onClick={() => loadStatus('EVOLUTION')}
              >
                Evolution QR
              </Button>
            </div>
          ) : (
            <span className="text-[11px] text-ink-400 flex items-center gap-1">
              <QrCode className="h-3.5 w-3.5" /> Línea administrada por KIPU AI
            </span>
          )}

          <Button
            variant="outline"
            size="xs"
            isLoading={loading}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => loadStatus()}
          >
            Actualizar
          </Button>
        </div>
      </SurfaceCard>
    </div>
  );
}

export default QrConnectionModal;