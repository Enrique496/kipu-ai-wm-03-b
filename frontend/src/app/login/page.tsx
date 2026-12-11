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
        {/* Panel Izquierdo: Identidad de Marca KIPU AI */}
        <SurfaceCard
          variant="hero"
          padding="lg"
          className="lg:col-span-6 flex flex-col justify-between space-y-6"
        >
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-mint-400 text-forest-950 font-bold text-sm flex items-center justify-center">
                KP
              </div>
              <div>
                <span className="font-bold text-white tracking-tight block leading-none">
                  KIPU AI
                </span>
                <span className="font-mono text-[10px] text-mint-300">
                  OPERATIONAL COMMAND CENTER
                </span>
              </div>
            </div>

            <div className="pt-4 space-y-2">
              <Badge tone="darkMint" dot>
                <Sparkles className="h-3 w-3" /> PLATAFORMA B2B MULTI-TENANT
              </Badge>
              <h1 className="text-2xl font-bold text-white leading-snug">
                Automatización conversacional y agendamiento en tiempo real.
              </h1>
              <p className="text-xs text-emerald-100/75 leading-relaxed">
                Cada empresa opera en un espacio aislado con su propio catálogo en Soles (S/), disponibilidad en vivo, calificación BANT y control de Human Handoff.
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-mint-400/15 space-y-2 text-[11px] text-emerald-100/75">
            <p className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-mint-400 shrink-0" />
              Aislamiento estricto por empresa (PostgreSQL RLS + JWT)
            </p>
            <p className="font-mono text-[10px] text-emerald-200/50">
              Arequipa, Perú · WhatsApp Cloud API v21.0 & Evolution QR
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
              rightIcon={<ArrowRight className="h-4 w-4" />}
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
                className="text-[11px] px-2.5 py-1 rounded-lg bg-mist hover:bg-forest-100 text-ink-900 border border-edge transition-colors"
              >
                Cliente: Barbería Don Piero
              </button>
              <button
                type="button"
                onClick={() => setEmail('admin@kipuai.pe')}
                className="text-[11px] px-2.5 py-1 rounded-lg bg-mist hover:bg-forest-100 text-ink-900 border border-edge transition-colors"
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