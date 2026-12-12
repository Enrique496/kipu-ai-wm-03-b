'use client';

import React, { useState } from 'react';
import { ArrowRight, Lock, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Badge, Button, Input, SurfaceCard } from '@/components/ui';

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;

    setSubmitting(true);
    setErrorMsg(null);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo iniciar sesión.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Panel Izquierdo: Identidad de Marca KIPU AI (#0D2E27 + #0DF2B5) */}
        <SurfaceCard
          variant="hero"
          padding="lg"
          className="lg:col-span-6 flex flex-col justify-between space-y-6"
        >
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-mint-400 text-forest-950 font-mono font-extrabold text-sm flex items-center justify-center shadow-[0_0_18px_rgba(13,242,181,0.28)]">
                KP
              </div>
              <div>
                <span className="font-bold text-[#F4F8F6] tracking-tight block leading-none">
                  KIPU AI
                </span>
                <span className="font-mono text-[10px] text-mint-400/90">
                  CENTRO DE CONTROL CONVERSACIONAL
                </span>
              </div>
            </div>

            <div className="pt-4 space-y-2.5">
              <Badge tone="darkMint" dot>
                <Sparkles className="h-3 w-3" /> ASISTENTE WHATSAPP 24/7
              </Badge>
              <h1 className="text-2xl font-bold text-[#F4F8F6] leading-snug">
                Atención automática y reservas confirmadas en tiempo real.
              </h1>
              <p className="text-xs text-[#C5DDD5] leading-relaxed">
                Gestiona tus horarios, catálogo en Soles (S/), chats de WhatsApp y seguimiento de clientes desde un espacio privado dedicado a tu negocio.
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-mint-400/15 space-y-2 text-[11px] text-[#C5DDD5]">
            <p className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-mint-400 shrink-0" />
              Datos aislados por sucursal con acceso seguro por rol
            </p>
            <p className="font-mono text-[10px] text-[#8FB3A8]">
              Arequipa, Perú · Integración oficial WhatsApp Cloud API
            </p>
          </div>
        </SurfaceCard>

        {/* Panel Derecho: Formulario de Acceso */}
        <SurfaceCard
          padding="lg"
          className="lg:col-span-6 flex flex-col justify-between space-y-5"
        >
          <div>
            <h2 className="text-lg font-bold text-ink-900">Iniciar Sesión</h2>
            <p className="text-xs text-ink-600 mt-0.5">
              Ingresa las credenciales asignadas a tu empresa.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Correo electrónico"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="usuario@tuempresa.pe"
              leftAddon={<Mail className="h-3.5 w-3.5" />}
            />

            <Input
              label="Contraseña"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              leftAddon={<Lock className="h-3.5 w-3.5" />}
            />

            {errorMsg && (
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 font-medium">
                {errorMsg}
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={submitting}
              className="w-full"
              rightIcon={<ArrowRight className="h-4 w-4 text-mint-400" />}
            >
              Ingresar al Centro de Control
            </Button>
          </form>

          {/* Accesos rápidos para rellenar correo en demos */}
          <div className="pt-3 border-t border-edge space-y-2">
            <p className="text-[10px] font-mono uppercase tracking-wider text-ink-400">
              Cuentas de demostración (completar correo)
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setEmail('piero@donpiero.pe')}
                className="text-[11px] font-medium px-2.5 py-1.5 rounded-lg bg-mist hover:bg-edge/80 text-ink-900 border border-edge transition-colors"
              >
                Cliente: Barbería Don Piero
              </button>
              <button
                type="button"
                onClick={() => setEmail('admin@kipuai.pe')}
                className="text-[11px] font-medium px-2.5 py-1.5 rounded-lg bg-mist hover:bg-edge/80 text-ink-900 border border-edge transition-colors"
              >
                Admin KipuAI (Multi-Empresa)
              </button>
            </div>
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
}