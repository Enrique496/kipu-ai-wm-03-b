import { Response } from 'express';

const tenantClients = new Map<string, Set<Response>>();

export function registerTenantSseClient(tenantId: string, res: Response): void {
  let clients = tenantClients.get(tenantId);
  if (!clients) {
    clients = new Set<Response>();
    tenantClients.set(tenantId, clients);
  }
  clients.add(res);

  res.on('close', () => {
    const set = tenantClients.get(tenantId);
    if (set) {
      set.delete(res);
      if (set.size === 0) {
        tenantClients.delete(tenantId);
      }
    }
  });
}

export function broadcastToTenant(tenantId: string, payload: unknown): void {
  const clients = tenantClients.get(tenantId);
  if (!clients || clients.size === 0) return;

  const serialized = `data: ${JSON.stringify(payload)}\n\n`;
  for (const clientRes of clients) {
    try {
      clientRes.write(serialized);
    } catch {
      clients.delete(clientRes);
    }
  }
}

export function getActiveSseTenantIds(): string[] {
  return Array.from(tenantClients.keys());
}