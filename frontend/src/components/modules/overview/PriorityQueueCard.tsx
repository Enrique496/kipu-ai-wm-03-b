'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { ArrowRight, Flame, ShieldAlert } from 'lucide-react';
import { DashboardSnapshot } from '@/lib/types';
import { Badge, Button, SurfaceCard } from '@/components/ui';

interface PriorityQueueCardProps {
  snapshot: DashboardSnapshot;
}

export function PriorityQueueCard({ snapshot }: PriorityQueueCardProps) {
  const priorityThreads = useMemo(() => {
    const convs = snapshot.conversations || [];
    const sorted = [...convs].sort((a, b) => {
      const scoreA = (a.handoffActive ? 1000 : 0) + (a.leadScore ?? 0);
      const scoreB = (b.handoffActive ? 1000 : 0) + (b.leadScore ?? 0);
      return scoreB - scoreA;
    });
    return sorted.slice(0, 4);
  }, [snapshot.conversations]);

  return (
    <SurfaceCard padding="md" className="flex flex-col justify-between h-full">
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-bold text-ink-900">
              Cola Prioritaria (Handoff & BANT)
            </h2>
            <p className="text-xs text-ink-400">
              Conversaciones ordenadas por urgencia comercial.
            </p>
          </div>
          <Link href="/inbox">
            <Button
              variant="ghost"
              size="xs"
              rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
            >
              Ver todos
            </Button>
          </Link>
        </div>

        {priorityThreads.length === 0 ? (
          <div className="py-8 text-center rounded-xl bg-mist/60 border border-dashed border-edge text-xs text-ink-400">
            Aún no hay conversaciones activas en este rubro. Usa <strong>Simular Demo</strong> para probar un flujo.
          </div>
        ) : (
          <div className="space-y-2">
            {priorityThreads.map((item) => (
              <div
                key={item.customerPhone}
                className="p-2.5 rounded-xl bg-mist/75 border border-edge flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-ink-900 truncate">
                      {item.customerName}
                    </span>
                    <span className="font-mono text-[10px] text-ink-400">
                      +{item.customerPhone}
                    </span>
                  </div>
                  <p className="text-[11px] text-ink-600 truncate mt-0.5">
                    {item.lastMessage || 'Conversación activa en WhatsApp'}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.handoffActive ? (
                    <Badge tone="warning" dot>
                      <ShieldAlert className="h-3 w-3" /> HANDOFF
                    </Badge>
                  ) : item.leadTemperature === 'CALIENTE' ? (
                    <Badge tone="hot" mono>
                      <Flame className="h-3 w-3" /> {item.leadScore ?? 80}
                    </Badge>
                  ) : (
                    <Badge tone="forest" mono>
                      {item.leadScore ?? 45} pts
                    </Badge>
                  )}

                  <Link href="/inbox">
                    <Button variant="outline" size="xs">
                      Abrir
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </SurfaceCard>
  );
}