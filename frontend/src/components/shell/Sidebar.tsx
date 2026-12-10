'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  CalendarRange,
  ChevronDown,
  Coins,
  Compass,
  Cpu,
  Flame,
  LayoutDashboard,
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
import { useDashboard } from '@/context/DashboardContext';
import { Badge, Button, IconButton } from '@/components/ui';
import { VerticalId } from '@/lib/types';
import { cn } from '@/lib/cn';

const VERTICAL_ITEMS: Array<{
  id: VerticalId;
  shortName: string;
  categoryLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'barberia',
    shortName: 'Barbería Don Piero',
    categoryLabel: 'Bloques por especialista',
    icon: Scissors,
  },
  {
    id: 'salon-belleza',
    shortName: 'Salón & Spa Aura',
    categoryLabel: 'Servicios estéticos',
    icon: Sparkles,
  },
  {
    id: 'turismo',
    shortName: 'Colca Tours AQP',
    categoryLabel: 'Control de cupos diarios',
    icon: Compass,
  },
];

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  badgeTone?: 'warning' | 'hot' | 'forest';
}

export function Sidebar() {
  const pathname = usePathname();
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

  const activeVertical = snapshot?.activeVertical || 'barberia';
  const currentVerticalMeta =
    VERTICAL_ITEMS.find((v) => v.id === activeVertical) || VERTICAL_ITEMS[0];
  const ActiveVerticalIcon = currentVerticalMeta.icon;

  const handleVerticalChange = async (id: VerticalId) => {
    if (id === activeVertical || switchingVertical) {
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

  const navGroups: Array<{ title: string; items: NavItem[] }> = [
    {
      title: 'Operación',
      items: [
        { href: '/', label: 'Centro de Control', icon: LayoutDashboard },
        {
          href: '/inbox',
          label: 'Bandeja Live',
          icon: MessageSquareText,
          badge: urgentAlertsCount > 0 ? urgentAlertsCount : undefined,
          badgeTone: 'warning',
        },
        { href: '/schedule', label: 'Agenda & Cupos', icon: CalendarRange },
        {
          href: '/leads',
          label: 'Leads & CRM',
          icon: Flame,
          badge: hotLeadsCount > 0 ? hotLeadsCount : undefined,
          badgeTone: 'hot',
        },
      ],
    },
    {
      title: 'Inteligencia',
      items: [
        { href: '/catalog', label: 'Catálogo & Reglas', icon: SlidersHorizontal },
        { href: '/swarm', label: 'Enjambre IA', icon: Cpu },
      ],
    },
    {
      title: 'Sistema',
      items: [
        { href: '/channels', label: 'Canales & QR', icon: QrCode },
        { href: '/finops', label: 'Consumo FinOps', icon: Coins },
        { href: '/ui-gallery', label: 'Galería UI', icon: Palette },
      ],
    },
  ];

  const renderSidebarBody = (isMobile = false) => {
    const isCompact = collapsed && !isMobile;

    return (
      <div className="flex flex-col h-full bg-surface border-r border-edge select-none">
        {/* Marca KIPU AI + Botón Colapsar */}
        <div
          className={cn(
            'h-16 px-3.5 border-b border-edge flex items-center shrink-0',
            isCompact ? 'justify-center' : 'justify-between'
          )}
        >
          {!isCompact && (
            <Link href="/" className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-forest-950 border border-mint-400/25 flex items-center justify-center shrink-0 shadow-sm">
                <span className="font-mono font-bold text-sm text-mint-400">KP</span>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-sm tracking-tight text-ink-900">
                    KIPU AI
                  </span>
                  <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-mist text-ink-600 border border-edge">
                    WM-03-B
                  </span>
                </div>
                <p className="text-[11px] text-ink-400 truncate">
                  {snapshot?.config.city || 'Arequipa, Perú'}
                </p>
              </div>
            </Link>
          )}

          {isMobile ? (
            <IconButton label="Cerrar menú" onClick={() => setMobileOpen(false)}>
              <X className="h-4 w-4" />
            </IconButton>
          ) : (
            <IconButton
              size="sm"
              variant="ghost"
              label={isCompact ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
              onClick={() => setCollapsed((prev) => !prev)}
            >
              {isCompact ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </IconButton>
          )}
        </div>

        {/* Selector Multi-Tenant / Rubro Config-Driven */}
        <div className="p-3 border-b border-edge relative">
          {isCompact ? (
            <div className="flex justify-center">
              <IconButton
                variant="outline"
                label={`Negocio activo: ${currentVerticalMeta.shortName}`}
                hasDot={sseConnected}
                onClick={() => {
                  setCollapsed(false);
                  setTenantMenuOpen(true);
                }}
              >
                <ActiveVerticalIcon className="h-4 w-4 text-forest-800" />
              </IconButton>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setTenantMenuOpen((prev) => !prev)}
                className="w-full p-2.5 rounded-xl bg-mist hover:bg-[#d7e0db] border border-edge transition-all text-left flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-8 w-8 rounded-lg bg-forest-800 text-mint-400 flex items-center justify-center shrink-0">
                    <ActiveVerticalIcon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-ink-900 truncate">
                      {switchingVertical ? 'Cambiando rubro...' : currentVerticalMeta.shortName}
                    </p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span
                        className={cn(
                          'h-1.5 w-1.5 rounded-full',
                          sseConnected ? 'bg-emerald-600 animate-pulse' : 'bg-amber-500'
                        )}
                      />
                      <span className="text-[10px] font-medium text-ink-600 truncate">
                        {sseConnected ? 'SSE Real-Time' : 'Reconectando'}
                      </span>
                    </div>
                  </div>
                </div>
                <ChevronDown
                  className={cn(
                    'h-4 w-4 text-ink-600 shrink-0 transition-transform',
                    tenantMenuOpen && 'rotate-180'
                  )}
                />
              </button>

              {tenantMenuOpen && (
                <div className="mt-1.5 p-1.5 rounded-xl bg-surface border border-edge shadow-card space-y-1">
                  <p className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-ink-400">
                    Cambiar Rubro Config-Driven
                  </p>
                  {VERTICAL_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isSelected = item.id === activeVertical;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleVerticalChange(item.id)}
                        className={cn(
                          'w-full px-2.5 py-2 rounded-lg text-left flex items-center gap-2.5 transition-colors',
                          isSelected
                            ? 'bg-forest-800 text-[#F4FAF8]'
                            : 'hover:bg-mist text-ink-900'
                        )}
                      >
                        <Icon
                          className={cn(
                            'h-3.5 w-3.5 shrink-0',
                            isSelected ? 'text-mint-400' : 'text-ink-600'
                          )}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{item.shortName}</p>
                          <p
                            className={cn(
                              'text-[10px] truncate',
                              isSelected ? 'text-emerald-200/75' : 'text-ink-400'
                            )}
                          >
                            {item.categoryLabel}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* Navegación Principal (compactada para evitar scroll vertical) */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-2 space-y-2.5">
          {navGroups.map((group) => (
            <div key={group.title} className="space-y-0.5">
              {!isCompact && (
                <p className="px-2.5 text-[10px] font-mono uppercase tracking-wider text-ink-400">
                  {group.title}
                </p>
              )}

              {group.items.map((item) => {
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
                      'flex items-center rounded-xl transition-all duration-150 group',
                      isCompact
                        ? 'justify-center h-9 w-9 mx-auto relative'
                        : 'justify-between px-3 py-1.5',
                      isActive
                        ? 'bg-forest-800 text-[#F4FAF8] font-semibold shadow-sm'
                        : 'text-ink-600 hover:text-ink-900 hover:bg-mist'
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0',
                          isActive
                            ? 'text-mint-400'
                            : 'text-ink-600 group-hover:text-ink-900'
                        )}
                      />
                      {!isCompact && <span className="text-xs truncate">{item.label}</span>}
                    </div>

                    {!isCompact && item.badge !== undefined && (
                      <Badge
                        tone={isActive ? 'darkMint' : item.badgeTone || 'forest'}
                        mono
                      >
                        {item.badge}
                      </Badge>
                    )}

                    {isCompact && item.badge !== undefined && (
                      <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-amber-500" />
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Pie del Sidebar: Simulador Demo + Estado WhatsApp */}
        <div className="p-3 border-t border-edge space-y-2.5 shrink-0">
          {isCompact ? (
            <div className="flex flex-col items-center gap-2">
              <IconButton
                variant="primary"
                label="Abrir Simulador WhatsApp (Ctrl+K)"
                onClick={() => setSimulatorOpen(true)}
              >
                <Zap className="h-4 w-4 text-mint-400" />
              </IconButton>
              <IconButton
                variant="outline"
                label="Estado Pasarela WhatsApp / QR"
                hasDot
                onClick={() => setQrModalOpen(true)}
              >
                <QrCode className="h-4 w-4" />
              </IconButton>
            </div>
          ) : (
            <>
              <Button
                variant="dark"
                size="sm"
                className="w-full justify-between"
                leftIcon={<Zap className="h-3.5 w-3.5 text-mint-400" />}
                rightIcon={
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-forest-800 text-mint-300">
                    Ctrl+K
                  </span>
                }
                onClick={() => setSimulatorOpen(true)}
              >
                Simulador Demo
              </Button>

              <button
                type="button"
                onClick={() => setQrModalOpen(true)}
                className="w-full px-3 py-2 rounded-xl bg-mist hover:bg-[#d7e0db] border border-edge flex items-center justify-between text-xs transition-colors"
              >
                <span className="flex items-center gap-2 text-ink-900 font-medium">
                  <QrCode className="h-3.5 w-3.5 text-forest-800" />
                  <span>
                    {snapshot?.whatsappDriver === 'CLOUD_API'
                      ? 'Meta Cloud v21.0'
                      : 'Evolution QR'}
                  </span>
                </span>
                <Badge tone="success" dot>
                  Activo
                </Badge>
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Barra superior móvil */}
      <div className="lg:hidden sticky top-0 z-30 h-14 px-4 bg-surface border-b border-edge flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <IconButton label="Abrir menú" onClick={() => setMobileOpen(true)}>
            <Menu className="h-4 w-4" />
          </IconButton>
          <span className="font-bold text-sm text-ink-900">KIPU AI</span>
          <Badge tone="forest" mono>
            WM-03-B
          </Badge>
        </div>
        <Button
          variant="dark"
          size="xs"
          leftIcon={<Zap className="h-3 w-3 text-mint-400" />}
          onClick={() => setSimulatorOpen(true)}
        >
          Simular
        </Button>
      </div>

      {/* Drawer móvil */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-forest-950/60 backdrop-blur-xs"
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