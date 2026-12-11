import { Router, Request, Response } from 'express';
import { getSupabaseAdmin } from '../db/supabaseAdmin';
import { requireAuth, resolveAuthFromToken } from '../middleware/requireAuth';
import { issueSseTicket } from '../middleware/sseTickets';

export function createAuthRoutes(): Router {
  const router = Router();

  // POST /api/auth/login — Inicia sesión con correo y contraseña de Supabase Auth
  router.post('/login', async (req: Request, res: Response) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');

      if (!email || !password) {
        res.status(400).json({
          error: 'MISSING_CREDENTIALS',
          message: 'Ingresa tu correo y contraseña.',
        });
        return;
      }

      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error || !data.session) {
        res.status(401).json({
          error: 'INVALID_CREDENTIALS',
          message: 'Correo o contraseña incorrectos.',
        });
        return;
      }

      const authContext = await resolveAuthFromToken(data.session.access_token);
      if (!authContext) {
        res.status(403).json({
          error: 'PROFILE_NOT_READY',
          message: 'Tu cuenta aún no tiene un perfil de empresa activo.',
        });
        return;
      }

      res.status(200).json({
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        expiresAt: data.session.expires_at,
        user: authContext,
      });
    } catch (err) {
      console.error('[AUTH LOGIN ERROR]', err);
      res.status(500).json({
        error: 'LOGIN_FAILED',
        message: 'Error interno al iniciar sesión.',
      });
    }
  });

  // GET /api/auth/me — Devuelve el perfil autenticado y las empresas permitidas
  router.get('/me', requireAuth, async (req: Request, res: Response) => {
    try {
      const auth = req.auth!;
      const supabase = getSupabaseAdmin();

      let query = supabase
        .from('tenants')
        .select('id, business_name, vertical_type, is_demo, active')
        .eq('active', true);

      if (auth.role !== 'SUPER_ADMIN') {
        query = query.eq('id', auth.effectiveTenantId);
      }

      const { data: tenants } = await query;

      res.status(200).json({
        user: auth,
        allowedTenants: tenants || [],
      });
    } catch (err) {
      console.error('[AUTH ME ERROR]', err);
      res.status(500).json({ error: 'ME_FAILED' });
    }
  });

  // POST /api/auth/sse-ticket — Emite ticket temporal (30s) para suscripción SSE aislada
  router.post('/sse-ticket', requireAuth, (req: Request, res: Response) => {
    const auth = req.auth!;
    const issued = issueSseTicket(auth);
    res.status(200).json({
      ...issued,
      tenantId: auth.effectiveTenantId,
    });
  });

  return router;
}