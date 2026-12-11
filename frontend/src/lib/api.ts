import { DashboardSnapshot, VerticalConfig, VerticalId } from './types';

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') || 'http://localhost:4000';

export const TOKEN_STORAGE_KEY = 'kipu_access_token';
export const TENANT_STORAGE_KEY = 'kipu_selected_tenant';
export const SESSION_COOKIE_NAME = 'kipu_session';

export type UserRole = 'SUPER_ADMIN' | 'CLIENT_ADMIN' | 'CLIENT_AGENT';

export interface AuthUser {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  profileTenantId: string | null;
  effectiveTenantId: string;
}

export interface AllowedTenant {
  id: string;
  business_name: string;
  vertical_type: string;
  is_demo: boolean;
  active: boolean;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  expiresAt?: number;
  user: AuthUser;
}

export interface MeResponse {
  user: AuthUser;
  allowedTenants: AllowedTenant[];
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getStoredTenantOverride(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TENANT_STORAGE_KEY);
}

export function persistSessionTokens(accessToken: string, tenantId?: string | null): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
  if (tenantId) {
    localStorage.setItem(TENANT_STORAGE_KEY, tenantId);
  }
  document.cookie = `${SESSION_COOKIE_NAME}=1; path=/; max-age=86400; SameSite=Lax`;
}

export function clearSessionTokens(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(TENANT_STORAGE_KEY);
  document.cookie = `${SESSION_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
}

async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {},
  tenantOverride?: string | null
): Promise<T> {
  const token = getStoredToken();
  const activeTenant = tenantOverride ?? getStoredTenantOverride();

  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (activeTenant) {
    headers.set('x-tenant-id', activeTenant);
  }

  const res = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
    cache: 'no-store',
  });

  if (res.status === 401 && endpoint !== '/api/auth/login') {
    clearSessionTokens();
    if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
      window.location.href = '/login';
    }
    throw new Error('Sesión expirada. Vuelve a iniciar sesión.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.error || `Error HTTP ${res.status}`);
  }

  return data as T;
}

// --- Endpoints de Autenticación ---

export async function loginRequest(email: string, password: string): Promise<LoginResponse> {
  return apiFetch<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function fetchMeRequest(tenantOverride?: string | null): Promise<MeResponse> {
  return apiFetch<MeResponse>('/api/auth/me', { method: 'GET' }, tenantOverride);
}

export async function requestSseStreamUrl(tenantOverride?: string | null): Promise<string> {
  const { ticket } = await apiFetch<{ ticket: string; expiresInSeconds: number }>(
    '/api/auth/sse-ticket',
    { method: 'POST' },
    tenantOverride
  );
  return `${API_BASE_URL}/api/dashboard/stream?ticket=${encodeURIComponent(ticket)}`;
}

// --- Endpoints del Centro de Control ---

export async function fetchDashboardState(
  tenantOverride?: string | null
): Promise<DashboardSnapshot> {
  return apiFetch<DashboardSnapshot>('/api/dashboard/state', { method: 'GET' }, tenantOverride);
}

export async function switchVertical(verticalId: VerticalId): Promise<DashboardSnapshot> {
  return apiFetch<DashboardSnapshot>(
    '/api/dashboard/vertical',
    {
      method: 'POST',
      body: JSON.stringify({ verticalId }),
    },
    verticalId
  );
}

export async function simulateCustomerMessage(payload: {
  phone?: string;
  name?: string;
  text: string;
}): Promise<{ replyText: string; pausedByHandoff: boolean; snapshot: DashboardSnapshot }> {
  return apiFetch('/api/dashboard/simulate-message', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function sendAgentReply(payload: {
  phone: string;
  name?: string;
  text: string;
}): Promise<{ ok: boolean; snapshot: DashboardSnapshot }> {
  return apiFetch('/api/dashboard/agent-reply', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function toggleCustomerHandoff(
  phone: string,
  active: boolean
): Promise<DashboardSnapshot> {
  return apiFetch('/api/dashboard/handoff/toggle', {
    method: 'POST',
    body: JSON.stringify({ phone, active }),
  });
}

export async function quickBookSlot(payload: {
  resourceId: string;
  timeSlot: string;
  customerName?: string;
  customerPhone?: string;
  serviceId?: string;
  pax?: number;
}): Promise<{ booked: boolean; message: string; snapshot: DashboardSnapshot }> {
  return apiFetch('/api/dashboard/schedule/quick-book', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function cancelBooking(
  bookingId: string
): Promise<{ cancelled: boolean; snapshot: DashboardSnapshot }> {
  return apiFetch('/api/dashboard/schedule/cancel', {
    method: 'POST',
    body: JSON.stringify({ bookingId }),
  });
}

export async function saveTenantConfig(
  config: Partial<VerticalConfig>
): Promise<{ saved: boolean; snapshot: DashboardSnapshot }> {
  return apiFetch('/api/dashboard/config', {
    method: 'PUT',
    body: JSON.stringify(config),
  });
}

export async function fetchWhatsAppStatus(driver?: 'CLOUD_API' | 'EVOLUTION') {
  const query = driver ? `?driver=${driver}` : '';
  return apiFetch<{
    driver: 'CLOUD_API' | 'EVOLUTION';
    connected: boolean;
    phoneNumberDisplay?: string;
    qrBase64?: string;
    detail?: string;
  }>(`/api/dashboard/whatsapp/status${query}`, { method: 'GET' });
}