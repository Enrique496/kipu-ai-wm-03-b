'use client';

import React, { useEffect, useState } from 'react';
import { X, QrCode, Cloud, RefreshCw, CheckCircle2, Copy } from 'lucide-react';
import { fetchWhatsAppConnectionStatus } from '@/lib/api';
import { WhatsAppConnectionStatus } from '@/lib/types';

interface QrConnectionModalProps {
  open: boolean;
  onClose: () => void;
}

export default function QrConnectionModal({ open, onClose }: QrConnectionModalProps) {
  const [status, setStatus] = useState<WhatsAppConnectionStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const loadStatus = async (driver?: 'CLOUD_API' | 'EVOLUTION') => {
    setLoading(true);
    try {
      const data = await fetchWhatsAppConnectionStatus(driver);
      setStatus(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      loadStatus();
    }
  }, [open]);

  if (!open) return null;

  const copyWebhook = () => {
    if (!status?.webhookUrl) return;
    navigator.clipboard.writeText(status.webhookUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="glass-panel rounded-3xl max-w-md w-full p-6 border border-sky-400/30 glow-ocean relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 h-8 w-8 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 hover:text-slate-100"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="h-10 w-10 rounded-2xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300">
            <QrCode className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-100">
              Pasarela Dual WhatsApp KIPU AI
            </h3>
            <p className="text-xs text-slate-400">
              Conmuta entre Evolution API (QR) y Meta Cloud API v21.0
            </p>
          </div>
        </div>

        {/* Selector de Driver en Vivo */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950 rounded-xl border border-slate-800 mb-4">
          <button
            onClick={() => loadStatus('EVOLUTION')}
            className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
              status?.driver === 'EVOLUTION'
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <QrCode className="h-3.5 w-3.5" />
            <span>Evolution API (QR)</span>
          </button>
          <button
            onClick={() => loadStatus('CLOUD_API')}
            className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
              status?.driver === 'CLOUD_API'
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Cloud className="h-3.5 w-3.5" />
            <span>Meta Cloud v21.0</span>
          </button>
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
            <RefreshCw className="h-6 w-6 animate-spin text-sky-400" />
            <span className="text-xs">Sincronizando adaptador de WhatsApp...</span>
          </div>
        ) : (
          status && (
            <div className="space-y-4">
              {status.driver === 'EVOLUTION' && status.qrBase64 && (
                <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-slate-900/90 border border-slate-800">
                  <img
                    src={status.qrBase64}
                    alt="WhatsApp QR Code"
                    className="h-48 w-48 rounded-xl border-4 border-white shadow-lg"
                  />
                  <p className="text-xs text-slate-300 mt-3 font-medium">
                    Escanea desde WhatsApp → Dispositivos vinculados
                  </p>
                </div>
              )}

              <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Instancia activa:</span>
                  <span className="font-mono text-slate-200">{status.instanceName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Estado del enlace:</span>
                  <span className="flex items-center gap-1 text-emerald-400 font-semibold">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Conectado y Operativo
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-800">
                  <span className="text-slate-400 block mb-1">Webhook Endpoint Unificado:</span>
                  <div className="flex items-center gap-1.5">
                    <code className="flex-1 font-mono text-[11px] bg-slate-950 px-2.5 py-1.5 rounded-lg text-sky-300 truncate">
                      {status.webhookUrl}
                    </code>
                    <button
                      onClick={copyWebhook}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] flex items-center gap-1"
                    >
                      <Copy className="h-3 w-3" />
                      <span>{copied ? 'Copiado' : 'Copiar'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}