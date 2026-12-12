'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Building2,
  CalendarRange,
  ChevronDown,
  Coins,
  Compass,
  Cpu,
  Flame,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  QrCode,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useDashboard } from '@/context/DashboardContext';
import { VerticalId } from '@/lib/types';
import { cn } from '@/lib/cn';

const VERTICAL_META: Record<
  string,
  {
    shortName: string;
    categoryLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  barberia: {
    shortName: 'Barbería Don Piero',
    categoryLabel: 'Bloques por especialista',
    icon: Scissors,
  },
  'salon-belleza': {
    shortName: 'Salón & Spa Aura',
    categoryLabel: 'Servicios estéticos',
    icon: Sparkles,
  },
  turismo: {
    shortName: 'Colca Tours AQP',
    categoryLabel: 'Control de cupos diarios',
    icon: Compass,
  },
};

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  badgeTone?: 'warning' | 'hot' | 'mint';
  adminOnly?: boolean;
}

const ADMIN_ROUTES = ['/swarm', '/finops', '/ui-gallery'];

export function Sidebar() {
  const pathname = usePathname();
  const { user, allowedTenants, isSuperAdmin, logout } = useAuth();
  const {
    snapshot,
    sseConnected,
    urgentAlertsCount,
    hotLeadsCount,
    selectVertical,
    setSimulatorOpen,
    setQrModalOpen,
  } = useDashboard();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [tenantMenuOpen, setTenantMenuOpen] = useState(false);
  const [switchingVertical, setSwitchingVertical] = useState(false);
  const [internalOpen, setInternalOpen] = useState(() =>
    ADMIN_ROUTES.some((route) => pathname.startsWith(route))
  );

  useEffect(() => {
    if (ADMIN_ROUTES.some((route) => pathname.startsWith(route))) {
      setInternalOpen(true);
    }
  }, [pathname]);

  const activeVertical =
    snapshot?.activeVertical || user?.effectiveTenantId || 'barberia';
  const isBarberClientView = !isSuperAdmin && activeVertical === 'barberia';

  const currentMeta = VERTICAL_META[activeVertical] || {
    shortName:
      snapshot?.config.businessName ||
      allowedTenants[0]?.business_name ||
      'Mi Empresa',
    categoryLabel: 'Operación WhatsApp',
    icon: Building2,
  };
  const ActiveVerticalIcon = currentMeta.icon;

  const switcherOptions = useMemo(() => {
    if (allowedTenants.length > 0) {
      return allowedTenants.map((t) => ({
        id: t.id as VerticalId,
        shortName: VERTICAL_META[t.id]?.shortName || t.business_name,
        categoryLabel:
          VERTICAL_META[t.id]?.categoryLabel ||
          (t.is_demo ? 'Empresa Demo' : 'Cliente Activo'),
        icon: VERTICAL_META[t.id]?.icon || Building2,
      }));
    }
    return Object.entries(VERTICAL_META).map(([id, meta]) => ({
      id: id as VerticalId,
      ...meta,
    }));
  }, [allowedTenants]);

  const handleVerticalChange = async (id: VerticalId) => {
    if (!isSuperAdmin || id === activeVertical || switchingVertical) {
      setTenantMenuOpen(false);
      return;
    }
    setSwitchingVertical(true);
    try {
      await selectVertical(id);
    } finally {
      setSwitchingVertical(false);
      setTenantMenuOpen(false);
    }
  };

  const navGroups = useMemo(() => {
    const rawGroups: Array<{
      id: string;
      title: string;
      collapsible?: boolean;
      items: NavItem[];
    }> = [
      {
        id: 'operacion',
        title: 'Operación',
        items: [
          {
            href: '/',
            label: isBarberClientView ? 'Panel de Hoy' : 'Centro de Control',
            icon: LayoutDashboard,
          },
          {
            href: '/inbox',
            label: isBarberClientView ? 'WhatsApp Live' : 'Bandeja Live',
            icon: MessageSquareText,
            badge: urgentAlertsCount > 0 ? urgentAlertsCount : undefined,
            badgeTone: 'warning',
          },
          {
            href: '/schedule',
            label: isBarberClientView ? 'Agenda y Sillones' : 'Agenda & Cupos',
            icon: CalendarRange,
          },
          {
            href: '/leads',
            label: isBarberClientView ? 'Clientes' : 'Leads & CRM',
            icon: Flame,
            badge: hotLeadsCount > 0 ? hotLeadsCount : undefined,
            badgeTone: 'hot',
          },
        ],
      },
      {
        id: 'configuracion',
        title: 'Configuración',
        items: [
          {
            href: '/catalog',
            label: isBarberClientView ? 'Servicios y Precios' : 'Catálogo & Reglas',
            icon: SlidersHorizontal,
          },
          {
            href: '/channels',
            label: isBarberClientView ? 'WhatsApp y QR' : 'Canales & QR',
            icon: QrCode,
          },
        ],
      },
      {
        id: 'interno',
        title: 'Interno KipuAI',
        collapsible: true,
        items: [
          { href: '/swarm', label: 'Enjambre IA', icon: Cpu, adminOnly: true },
          { href: '/finops', label: 'Consumo FinOps', icon: Coins, adminOnly: true },
          { href: '/ui-gallery', label: 'Galería UI', icon: Palette, adminOnly: true },
        ],
      },
    ];

    return rawGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => !item.adminOnly || isSuperAdmin),
      }))
      .filter((group) => group.items.length > 0);
  }, [isSuperAdmin, isBarberClientView, urgentAlertsCount, hotLeadsCount]);

  const renderBadge = (count: number, tone: NavItem['badgeTone'], isActive: boolean) => {
    if (tone === 'warning') {
      return (
        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#D97706] text-white leading-none tabular-nums">
          {count}
        </span>
      );
    }
    if (tone === 'hot') {
      return (
        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#E11D48] text-white leading-none tabular-nums">
          {count}
        </span>
      );
    }
    return (
      <span
        className={cn(
          'font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none tabular-nums',
          isActive
            ? 'bg-mint-400 text-forest-950'
            : 'bg-forest-900 text-mint-400 border border-forest-border'
        )}
      >
        {count}
      </span>
    );
  };

  const renderSidebarBody = (isMobile = false) => {
    const isCompact = collapsed && !isMobile;

    return (
      <div className="flex flex-col h-full bg-forest-950 text-[#F4F8F6] border-r border-forest-border select-none">
        {/* Marca KIPU AI + Botón Colapsar */}
        <div
          className={cn(
            'h-14 px-3.5 border-b border-forest-border flex items-center shrink-0',
            isCompact ? 'justify-center' : 'justify-between'
          )}
        >
          {!isCompact && (
            <Link href="/" className="flex items-center gap-2.5 min-w-0 group">
              <div className="h-8 w-8 rounded-xl bg-mint-400 flex items-center justify-center shrink-0 shadow-[0_0_16px_rgba(13,242,181,0.22)]">
                <span className="font-mono font-extrabold text-xs text-forest-950 tracking-tight">
                  KP
                </span>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-sm tracking-tight text-[#F4F8F6] group-hover:text-mint-400 transition-colors">
                    KIPU AI
                  </span>
                  {isSuperAdmin && (
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-forest-900 text-mint-400/90 border border-forest-border leading-none">
                      WM-03-B
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-[#8FB3A8] truncate">
                  {snapshot?.config.city || 'Arequipa, Perú'}
                </p>
              </div>
            </Link>
          )}

          {isMobile ? (
            <button
              type="button"
              aria-label="Cerrar menú"
              onClick={() => setMobileOpen(false)}
              className="h-8 w-8 rounded-lg text-[#93B5AC] hover:text-[#F4F8F6] hover:bg-forest-900 flex items-center justify-center transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              aria-label={isCompact ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
              title={isCompact ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
              onClick={() => setCollapsed((prev) => !prev)}
              className="h-8 w-8 rounded-lg text-[#93B5AC] hover:text-mint-400 hover:bg-forest-900 flex items-center justify-center transition-colors"
            >
              {isCompact ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        {/* Tarjeta de Empresa Activa */}
        <div className="p-2.5 border-b border-forest-border relative shrink-0">
          {isCompact ? (
            <div className="flex justify-center">
              <button
                type="button"
                title={`Empresa: ${currentMeta.shortName}`}
                aria-label={`Empresa: ${currentMeta.shortName}`}
                onClick={() => {
                  setCollapsed(false);
                  if (isSuperAdmin) setTenantMenuOpen(true);
                }}
                className="relative h-10 w-10 rounded-xl bg-forest-900 hover:bg-forest-active border border-forest-border text-mint-400 flex items-center justify-center transition-colors"
              >
                <ActiveVerticalIcon className="h-4 w-4" />
                <span
                  className={cn(
                    'absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-forest-950',
                    sseConnected ? 'bg-mint-400' : 'bg-[#D97706]'
                  )}
                />
              </button>
            </div>
          ) : isSuperAdmin ? (
            <>
              <button
                type="button"
                onClick={() => setTenantMenuOpen((prev) => !prev)}
                className="w-full p-2 rounded-xl bg-forest-900 hover:bg-forest-active border border-forest-border transition-colors text-left flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-8 w-8 rounded-lg bg-forest-active border border-mint-400/25 text-mint-400 flex items-center justify-center shrink-0">
                    <ActiveVerticalIcon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#F4F8F6] truncate">
                      {switchingVertical
                        ? 'Cambiando empresa...'
                        : currentMeta.shortName}
                    </p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span
                        className={cn(
                          'h-1.5 w-1.5 rounded-full',
                          sseConnected
                            ? 'bg-mint-400 animate-pulse'
                            : 'bg-[#D97706]'
                        )}
                      />
                      <span className="text-[10px] font-medium text-[#93B5AC] truncate">
                        {sseConnected ? 'SSE Real-Time' : 'Reconectando'}
                      </span>
                    </div>
                  </div>
                </div>
                <ChevronDown
                  className={cn(
                    'h-4 w-4 text-[#93B5AC] shrink-0 transition-transform',
                    tenantMenuOpen && 'rotate-180 text-mint-400'
                  )}
                />
              </button>

              {tenantMenuOpen && (
                <div className="mt-1.5 p-1.5 rounded-xl bg-[#09221D] border border-forest-border shadow-xl space-y-1">
                  <p className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-[#7FA69B]">
                    Cambiar Empresa (Demo)
                  </p>
                  {switcherOptions.map((item) => {
                    const Icon = item.icon;
                    const isSelected = item.id === activeVertical;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleVerticalChange(item.id)}
                        className={cn(
                          'w-full px-2.5 py-1.5 rounded-lg text-left flex items-center gap-2.5 transition-colors',
                          isSelected
                            ? 'bg-forest-active text-[#F4F8F6] border border-mint-400/25'
                            : 'hover:bg-forest-900 text-[#C5DDD5]'
                        )}
                      >
                        <Icon
                          className={cn(
                            'h-3.5 w-3.5 shrink-0',
                            isSelected ? 'text-mint-400' : 'text-[#8FB3A8]'
                          )}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">
                            {item.shortName}
                          </p>
                          <p className="text-[10px] truncate text-[#8FB3A8]">
                            {item.categoryLabel}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div className="w-full p-2 rounded-xl bg-forest-900 border border-forest-border flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-forest-active border border-mint-400/25 text-mint-400 flex items-center justify-center shrink-0">
                <ActiveVerticalIcon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#F4F8F6] truncate">
                  {currentMeta.shortName}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      sseConnected ? 'bg-mint-400 animate-pulse' : 'bg-[#D97706]'
                    )}
                  />
                  <span className="text-[10px] font-medium text-[#93B5AC] truncate">
                    {sseConnected ? 'WhatsApp en vivo' : 'Reconectando'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Navegación Principal */}
        <nav
  className={cn(
    'flex-1 overflow-y-auto sidebar-scroll px-2.5',
    isCompact ? 'py-1.5 space-y-1.5' : 'py-2 space-y-2.5'
  )}
>
          {navGroups.map((group) => {
            const isCollapsible = Boolean(group.collapsible && !isCompact);
            const showItems = !isCollapsible || internalOpen;

            return (
              <div key={group.id} className="space-y-0.5">
                {!isCompact && (
                  isCollapsible ? (
                    <button
                      type="button"
                      onClick={() => setInternalOpen((prev) => !prev)}
                      className="w-full px-2.5 py-1 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#7FA69B] hover:text-mint-400 transition-colors"
                    >
                      <span>{group.title}</span>
                      <ChevronDown
                        className={cn(
                          'h-3 w-3 transition-transform',
                          internalOpen && 'rotate-180'
                        )}
                      />
                    </button>
                  ) : (
                    <p className="px-2.5 py-0.5 text-[10px] font-mono uppercase tracking-wider text-[#7FA69B]">
                      {group.title}
                    </p>
                  )
                )}

                {showItems &&
                  group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive =
                      item.href === '/'
                        ? pathname === '/'
                        : pathname.startsWith(item.href);

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => isMobile && setMobileOpen(false)}
                        title={isCompact ? item.label : undefined}
                        className={cn(
                          'relative flex items-center rounded-xl transition-all duration-150 group',
                          isCompact
  ? 'justify-center h-8 w-8 mx-auto'
  : 'justify-between px-3 py-1.5',
                          isActive
                            ? 'bg-forest-active text-[#F4F8F6] font-semibold shadow-sm'
                            : 'text-[#A8C6BD] hover:text-[#F4F8F6] hover:bg-forest-900/75'
                        )}
                      >
                        {/* Indicador lateral Emerald Surge Mint */}
                        {isActive && !isCompact && (
                          <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-mint-400" />
                        )}

                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={cn(
                              'h-4 w-4 shrink-0 transition-colors',
                              isActive
                                ? 'text-mint-400'
                                : 'text-[#8FB3A8] group-hover:text-[#F4F8F6]'
                            )}
                          />
                          {!isCompact && (
                            <span className="text-xs truncate">{item.label}</span>
                          )}
                        </div>

                        {!isCompact &&
                          item.badge !== undefined &&
                          renderBadge(item.badge, item.badgeTone, isActive)}

                        {isCompact && item.badge !== undefined && (
                          <span
                            className={cn(
                              'absolute top-1 right-1 h-2 w-2 rounded-full ring-2 ring-forest-950',
                              item.badgeTone === 'hot'
                                ? 'bg-[#E11D48]'
                                : 'bg-[#D97706]'
                            )}
                          />
                        )}
                      </Link>
                    );
                  })}
              </div>
            );
          })}
        </nav>

        {/* Pie del Sidebar: Simulador + Estado WA + Perfil & Logout */}
        <div className="p-2.5 border-t border-forest-border space-y-1.5 shrink-0">
          {isCompact ? (
            <div className="flex flex-col items-center gap-1.5">
              {isSuperAdmin && (
                <button
                  type="button"
                  title="Abrir Simulador WhatsApp (Ctrl+K)"
                  aria-label="Abrir Simulador WhatsApp (Ctrl+K)"
                  onClick={() => setSimulatorOpen(true)}
                  className="h-9 w-9 rounded-xl bg-mint-400 hover:bg-mint-300 text-forest-950 flex items-center justify-center transition-colors shadow-sm"
                >
                  <Zap className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                title="Estado Pasarela WhatsApp / QR"
                aria-label="Estado Pasarela WhatsApp / QR"
                onClick={() => setQrModalOpen(true)}
                className="relative h-9 w-9 rounded-xl bg-forest-900 hover:bg-forest-active border border-forest-border text-[#C5DDD5] hover:text-mint-400 flex items-center justify-center transition-colors"
              >
                <QrCode className="h-4 w-4" />
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-mint-400" />
              </button>
              <button
                type="button"
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
                onClick={logout}
                className="h-9 w-9 rounded-xl text-rose-400 hover:text-rose-300 hover:bg-rose-500/15 flex items-center justify-center transition-colors"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <>
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => setSimulatorOpen(true)}
                  className="w-full px-3 py-2 rounded-xl bg-mint-400 hover:bg-mint-300 text-forest-950 font-semibold text-xs flex items-center justify-between transition-colors shadow-[0_0_20px_rgba(13,242,181,0.16)]"
                >
                  <span className="flex items-center gap-2">
                    <Zap className="h-3.5 w-3.5 fill-forest-950/20" />
                    <span>Simulador Demo</span>
                  </span>
                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-forest-950/15 text-forest-950 leading-none">
                    Ctrl+K
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setQrModalOpen(true)}
                className="w-full px-2.5 py-1.5 rounded-xl bg-forest-900 hover:bg-forest-active border border-forest-border flex items-center justify-between text-xs transition-colors"
              >
                <span className="flex items-center gap-2 text-[#E2EFEA] font-medium truncate">
                  <QrCode className="h-3.5 w-3.5 text-mint-400 shrink-0" />
                  <span className="truncate">
                    {!isSuperAdmin
                      ? 'WhatsApp Bot'
                      : snapshot?.whatsappDriver === 'CLOUD_API'
                      ? 'Meta Cloud v21.0'
                      : 'Evolution QR'}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-mint-400/15 border border-mint-400/30 text-[10px] font-semibold text-mint-400 shrink-0">
                  <span className="h-1.5 w-1.5 rounded-full bg-mint-400" />
                  Activo
                </span>
              </button>

              {/* Perfil Autenticado + Botón Cerrar Sesión */}
              <div className="px-2.5 py-1.5 rounded-xl bg-[#09221D] border border-forest-border flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#F4F8F6] truncate">
                    {user?.fullName || 'Usuario'}
                  </p>
                  <p className="font-mono text-[10px] text-[#7FA69B] truncate">
                    {isSuperAdmin ? 'SUPER_ADMIN · KipuAI' : 'ADMIN DE EMPRESA'}
                  </p>
                </div>
                <button
                  type="button"
                  title="Cerrar sesión"
                  aria-label="Cerrar sesión"
                  onClick={logout}
                  className="h-7 w-7 rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-500/15 flex items-center justify-center shrink-0 transition-colors"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Barra superior móvil en #0D2E27 */}
      <div className="lg:hidden sticky top-0 z-30 h-14 px-4 bg-forest-950 text-[#F4F8F6] border-b border-forest-border flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            aria-label="Abrir menú"
            onClick={() => setMobileOpen(true)}
            className="h-8 w-8 rounded-lg bg-forest-900 border border-forest-border text-[#F4F8F6] flex items-center justify-center"
          >
            <Menu className="h-4 w-4" />
          </button>
          <span className="font-bold text-sm text-[#F4F8F6]">KIPU AI</span>
          {isSuperAdmin && (
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-forest-900 text-mint-400 border border-forest-border">
              WM-03-B
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => setSimulatorOpen(true)}
              className="px-2.5 py-1.5 rounded-lg bg-mint-400 text-forest-950 font-semibold text-xs inline-flex items-center gap-1"
            >
              <Zap className="h-3 w-3" />
              Simular
            </button>
          )}
          <button
            type="button"
            aria-label="Cerrar sesión"
            onClick={logout}
            className="h-8 w-8 rounded-lg text-rose-400 hover:bg-rose-500/15 flex items-center justify-center"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Drawer móvil */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-forest-950/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] h-full z-10">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}

      {/* Sidebar fijo en escritorio */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 h-screen sticky top-0 transition-all duration-200',
          collapsed ? 'w-[72px]' : 'w-[248px]'
        )}
      >
        {renderSidebarBody(false)}
      </aside>
    </>
  );
}