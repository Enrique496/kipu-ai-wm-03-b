import crypto from 'crypto';
import { AuthContext } from './requireAuth';

interface StoredTicket {
  auth: AuthContext;
  expiresAt: number;
}

const TICKET_TTL_MS = 30_000;
const ticketStore = new Map<string, StoredTicket>();

// Limpieza periódica cada 60s para evitar acumulación en memoria
setInterval(() => {
  const now = Date.now();
  for (const [key, value] of ticketStore.entries()) {
    if (value.expiresAt <= now) {
      ticketStore.delete(key);
    }
  }
}, 60_000).unref();

export function issueSseTicket(auth: AuthContext): {
  ticket: string;
  expiresInSeconds: number;
} {
  const ticket = crypto.randomBytes(32).toString('hex');
  ticketStore.set(ticket, {
    auth,
    expiresAt: Date.now() + TICKET_TTL_MS,
  });

  return {
    ticket,
    expiresInSeconds: Math.floor(TICKET_TTL_MS / 1000),
  };
}

export function consumeSseTicket(ticket: string): AuthContext | null {
  const record = ticketStore.get(ticket);
  if (!record) return null;

  // Un solo uso: se elimina inmediatamente al consumirlo
  ticketStore.delete(ticket);

  if (record.expiresAt <= Date.now()) {
    return null;
  }

  return record.auth;
}