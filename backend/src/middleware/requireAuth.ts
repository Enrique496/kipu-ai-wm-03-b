import { NextFunction, Request, Response } from 'express';
import { getSupabaseAdmin } from '../db/supabaseAdmin';

export type UserRole = 'SUPER_ADMIN' | 'CLIENT_ADMIN' | 'CLIENT_AGENT';

export interface AuthContext {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  /** Empresa asignada al perfil (null solo para SUPER_ADMIN) */
  profileTenantId: string | null;
  /** Empresa efectiva sobre la que se ejecuta la petición actual */
  effectiveTenantId: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

interface ProfileRow {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  tenant_id: string | null;
  active: boolean;
}

export async function resolveAuthFromToken(
  token: string,
  requestedTenantId?: string
): Promise<AuthContext | null> {
  const supabase = getSupabaseAdmin();

  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  if (userError || !userData?.user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, email, full_name, role, tenant_id, active')
    .eq('id', userData.user.id)
    .single<ProfileRow>();

  if (profileError || !profile || !profile.active) {
    return null;
  }

  // Bloqueo estricto de aislamiento:
  // Clientes SIEMPRE quedan fijados a su propio profile.tenant_id
  let effectiveTenantId: string;

  if (profile.role === 'SUPER_ADMIN') {
    effectiveTenantId =
      requestedTenantId?.trim() ||
      process.env.ACTIVE_VERTICAL?.trim() ||
      'barberia';
  } else {
    if (!profile.tenant_id) {
      return null;
    }
    effectiveTenantId = profile.tenant_id;
  }

  return {
    userId: profile.id,
    email: profile.email || userData.user.email || '',
    fullName: profile.full_name,
    role: profile.role,
    profileTenantId: profile.tenant_id,
    effectiveTenantId,
  };
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'Se requiere un token Bearer válido para acceder a este recurso.',
      });
      return;
    }

    const token = authHeader.slice(7).trim();
    const headerTenant =
      typeof req.headers['x-tenant-id'] === 'string'
        ? req.headers['x-tenant-id']
        : undefined;
    const queryTenant =
      typeof req.query.tenantId === 'string' ? req.query.tenantId : undefined;

    const authContext = await resolveAuthFromToken(
      token,
      headerTenant || queryTenant
    );

    if (!authContext) {
      res.status(401).json({
        error: 'INVALID_SESSION',
        message: 'Sesión expirada, perfil inactivo o sin empresa asignada.',
      });
      return;
    }

    req.auth = authContext;
    next();
  } catch (err) {
    console.error('[AUTH MIDDLEWARE ERROR]', err);
    res.status(500).json({
      error: 'AUTH_INTERNAL_ERROR',
      message: 'No se pudo validar la sesión contra el proveedor de identidad.',
    });
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      res.status(401).json({ error: 'UNAUTHORIZED' });
      return;
    }

    if (!allowedRoles.includes(req.auth.role)) {
      res.status(403).json({
        error: 'FORBIDDEN',
        message: 'Tu perfil no tiene permisos para ejecutar esta acción.',
      });
      return;
    }

    next();
  };
}