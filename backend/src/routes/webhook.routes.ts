import { Router, Request, Response } from 'express';

export interface IncomingWebhookPayload {
  phone: string;
  name: string;
  text: string;
  phoneNumberId?: string;
  wamid?: string;
}

interface PendingMessageBatch {
  phone: string;
  name: string;
  texts: string[];
  phoneNumberId?: string;
  wamid?: string;
  timer: ReturnType<typeof setTimeout>;
}

const DEBOUNCE_WINDOW_MS = 3000; // 3.0 segundos para agrupar ráfagas de mensajes
const MAX_WAMID_CACHE = 2000;

const processedWamids = new Set<string>();
const pendingBatches = new Map<string, PendingMessageBatch>();

function isDuplicateWamid(wamid?: string): boolean {
  if (!wamid) return false;
  if (processedWamids.has(wamid)) return true;

  processedWamids.add(wamid);
  if (processedWamids.size > MAX_WAMID_CACHE) {
    const oldest = processedWamids.values().next().value;
    if (oldest) processedWamids.delete(oldest);
  }
  return false;
}

export function createWebhookRoutes(
  processIncomingWhatsAppMessage: (
    payload: IncomingWebhookPayload
  ) => Promise<{ replyText: string; pausedByHandoff: boolean }>
): Router {
  const router = Router();

  function enqueueDebouncedMessage(payload: IncomingWebhookPayload): void {
    const cleanPhone = payload.phone.replace(/\D/g, '');
    const batchKey = `${payload.phoneNumberId || 'default'}:${cleanPhone}`;
    const existing = pendingBatches.get(batchKey);

    if (existing) {
      clearTimeout(existing.timer);
      existing.texts.push(payload.text);
      if (payload.name && !payload.name.startsWith('Cliente ')) {
        existing.name = payload.name;
      }
      existing.timer = setTimeout(() => {
        pendingBatches.delete(batchKey);
        void processIncomingWhatsAppMessage({
          phone: existing.phone,
          name: existing.name,
          text: existing.texts.join('\n'),
          phoneNumberId: existing.phoneNumberId,
          wamid: existing.wamid,
        }).catch((err) => console.error('[WEBHOOK DEBOUNCE EXEC ERR]', err));
      }, DEBOUNCE_WINDOW_MS);
      return;
    }

    const timer = setTimeout(() => {
      const batch = pendingBatches.get(batchKey);
      pendingBatches.delete(batchKey);
      if (!batch) return;

      void processIncomingWhatsAppMessage({
        phone: batch.phone,
        name: batch.name,
        text: batch.texts.join('\n'),
        phoneNumberId: batch.phoneNumberId,
        wamid: batch.wamid,
      }).catch((err) => console.error('[WEBHOOK DEBOUNCE EXEC ERR]', err));
    }, DEBOUNCE_WINDOW_MS);

    pendingBatches.set(batchKey, {
      phone: cleanPhone,
      name: payload.name,
      texts: [payload.text],
      phoneNumberId: payload.phoneNumberId,
      wamid: payload.wamid,
      timer,
    });
  }

  // Verificación oficial GET para Meta WhatsApp Cloud API v21.0
  router.get('/whatsapp', (req: Request, res: Response) => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    const expectedToken = process.env.META_VERIFY_TOKEN || 'kipu_wm03b_verify_secret_2026';

    if (mode === 'subscribe' && token === expectedToken) {
      return res.status(200).send(challenge);
    }
    return res.status(403).json({ error: 'Token de verificación inválido' });
  });

  // Recepción unificada POST (Meta Cloud API v21.0 + Evolution API v2 + Directo)
  router.post('/whatsapp', async (req: Request, res: Response) => {
    try {
      const body = req.body;

      // 1. Formato Meta Cloud API v21.0
      if (body?.object === 'whatsapp_business_account') {
        const value = body.entry?.[0]?.changes?.[0]?.value;
        const phoneNumberId: string | undefined = value?.metadata?.phone_number_id;
        const msg = value?.messages?.[0];
        const contact = value?.contacts?.[0];

        if (msg && msg.from) {
          const wamid: string | undefined = msg.id;
          if (isDuplicateWamid(wamid)) {
            return res.status(200).json({ status: 'DUPLICATE_WAMID_IGNORED' });
          }

          const phone = String(msg.from);
          const name = contact?.profile?.name || 'Cliente Meta WA';
          const text =
            msg.text?.body ||
            msg.interactive?.button_reply?.title ||
            msg.interactive?.list_reply?.title ||
            '';

          if (text) {
            enqueueDebouncedMessage({ phone, name, text, phoneNumberId, wamid });
          }
        }
        // Respuesta inmediata < 800 ms exigida por Meta para evitar reintentos
        return res.status(200).json({ status: 'EVENT_RECEIVED' });
      }

      // 2. Formato Evolution API v2 (messages.upsert)
      if (body?.event === 'messages.upsert' || body?.data?.message) {
        const data = body.data;
        if (data?.key?.fromMe) {
          return res.status(200).json({ status: 'IGNORED_FROM_ME' });
        }

        const wamid: string | undefined = data?.key?.id;
        if (isDuplicateWamid(wamid)) {
          return res.status(200).json({ status: 'DUPLICATE_WAMID_IGNORED' });
        }

        const remoteJid: string = data?.key?.remoteJid || '';
        const phone = remoteJid.replace('@s.whatsapp.net', '');
        const name = data?.pushName || 'Cliente WhatsApp';
        const text =
          data?.message?.conversation ||
          data?.message?.extendedTextMessage?.text ||
          '';

        if (phone && text) {
          enqueueDebouncedMessage({ phone, name, text, wamid });
        }
        return res.status(200).json({ status: 'EVOLUTION_EVENT_PROCESSED' });
      }

      // 3. Payload directo genérico (pruebas síncronas desde PowerShell/Postman)
      if (body?.phone && body?.text) {
        if (body.wamid && isDuplicateWamid(String(body.wamid))) {
          return res.status(200).json({ status: 'DUPLICATE_WAMID_IGNORED' });
        }

        const result = await processIncomingWhatsAppMessage({
          phone: String(body.phone),
          name: String(body.name || 'Cliente Directo'),
          text: String(body.text),
          phoneNumberId: body.phoneNumberId ? String(body.phoneNumberId) : undefined,
          wamid: body.wamid ? String(body.wamid) : undefined,
        });
        return res.status(200).json(result);
      }

      return res.status(200).json({ status: 'NO_ACTION_REQUIRED' });
    } catch (error) {
      return res.status(500).json({
        error: 'Error procesando webhook de WhatsApp',
        details: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });

  return router;
}