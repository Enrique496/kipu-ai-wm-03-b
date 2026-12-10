import fs from 'node:fs';
import path from 'node:path';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  Booking,
  ChatMessage,
  HandoffRecord,
  PersistedState,
  VerticalConfig,
  VerticalId,
} from '../types';

const VERTICAL_IDS: VerticalId[] = ['barberia', 'salon-belleza', 'turismo'];

export class StorageProvider {
  private driver: 'SUPABASE' | 'LOCAL_JSON';
  private supabase: SupabaseClient | null = null;
  private configsDir: string;
  private stateFilePath: string;

  private configsCache: Partial<Record<VerticalId, VerticalConfig>> = {};
  private phoneIdToVertical: Map<string, VerticalId> = new Map();
  private state: PersistedState;

  constructor() {
    this.configsDir = path.resolve(__dirname, '../../configs');
    this.stateFilePath = path.resolve(__dirname, '../../data/state.json');

    const requestedDriver = (process.env.DB_DRIVER || 'LOCAL_JSON').toUpperCase();
    const url = process.env.SUPABASE_URL?.trim();
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

    if (requestedDriver === 'SUPABASE' && url && serviceKey) {
      this.driver = 'SUPABASE';
      this.supabase = createClient(url, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
    } else {
      if (requestedDriver === 'SUPABASE') {
        console.warn(
          '[KIPU DB] DB_DRIVER=SUPABASE pero faltan credenciales. Usando respaldo LOCAL_JSON.'
        );
      }
      this.driver = 'LOCAL_JSON';
    }

    const initialVertical = (process.env.ACTIVE_VERTICAL as VerticalId) || 'barberia';
    this.state = {
      activeVertical: VERTICAL_IDS.includes(initialVertical) ? initialVertical : 'barberia',
      bookings: [],
      messages: [],
      handoffs: {},
    };
  }

  public getDriverName(): 'SUPABASE' | 'LOCAL_JSON' {
    return this.driver;
  }

  public async init(): Promise<void> {
    this.loadLocalDiskFallback();

    if (this.driver === 'SUPABASE' && this.supabase) {
      try {
        await this.syncTenantsWithSupabase();
        await this.loadOperationalDataFromSupabase();
        this.writeLocalStateFile();
        console.log('[KIPU DB] Conectado a Supabase (PostgreSQL + JSONB) correctamente.');
      } catch (err) {
        console.error('[KIPU DB ERROR] Fallo al sincronizar con Supabase, operando con caché local:', err);
      }
    } else {
      console.log('[KIPU DB] Operando en modo local (backend/data/state.json).');
    }
  }

  private loadLocalConfigFile(verticalId: VerticalId): VerticalConfig {
    const filePath = path.join(this.configsDir, `${verticalId}.json`);
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as VerticalConfig;
  }

  private loadLocalDiskFallback(): void {
    for (const id of VERTICAL_IDS) {
      this.configsCache[id] = this.loadLocalConfigFile(id);
    }

    this.refreshPhoneNumberMappings();

    if (fs.existsSync(this.stateFilePath)) {
      try {
        const raw = fs.readFileSync(this.stateFilePath, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<PersistedState>;
        this.state.activeVertical = parsed.activeVertical || this.state.activeVertical;
        this.state.bookings = Array.isArray(parsed.bookings) ? parsed.bookings : [];
        this.state.messages = Array.isArray(parsed.messages) ? parsed.messages : [];
        this.state.handoffs =
          parsed.handoffs && typeof parsed.handoffs === 'object' ? parsed.handoffs : {};
      } catch {
        // Mantener estado vacío por defecto si el archivo local está corrupto
      }
    }
  }

  private refreshPhoneNumberMappings(): void {
    this.phoneIdToVertical.clear();

    // Mapeo opcional desde variables de entorno (META_PHONE_ID_BARBERIA, etc.)
    const envMap: Record<VerticalId, string | undefined> = {
      barberia: process.env.META_PHONE_ID_BARBERIA || process.env.META_PHONE_NUMBER_ID,
      'salon-belleza': process.env.META_PHONE_ID_SALON,
      turismo: process.env.META_PHONE_ID_TURISMO,
    };

    for (const id of VERTICAL_IDS) {
      const envPhoneId = envMap[id]?.trim();
      if (envPhoneId) {
        this.phoneIdToVertical.set(envPhoneId, id);
      }
    }
  }

  private async syncTenantsWithSupabase(): Promise<void> {
    if (!this.supabase) return;

    const { data: existingTenants, error } = await this.supabase
      .from('tenants')
      .select('id, phone_number_id, config_data');

    if (error) throw error;

    const existingMap = new Map(
      (existingTenants || []).map((row) => [row.id as VerticalId, row])
    );

    for (const id of VERTICAL_IDS) {
      const existing = existingMap.get(id);
      if (existing && existing.config_data) {
        this.configsCache[id] = existing.config_data as VerticalConfig;
        if (existing.phone_number_id) {
          this.phoneIdToVertical.set(String(existing.phone_number_id), id);
        }
      } else {
        const localCfg = this.configsCache[id] || this.loadLocalConfigFile(id);
        const envPhoneId =
          id === 'barberia'
            ? process.env.META_PHONE_ID_BARBERIA || process.env.META_PHONE_NUMBER_ID || null
            : id === 'salon-belleza'
            ? process.env.META_PHONE_ID_SALON || null
            : process.env.META_PHONE_ID_TURISMO || null;

        await this.supabase.from('tenants').upsert({
          id: localCfg.id,
          phone_number_id: envPhoneId,
          business_name: localCfg.businessName,
          category: localCfg.category,
          mode: localCfg.mode,
          config_data: localCfg,
          updated_at: new Date().toISOString(),
        });

        if (envPhoneId) {
          this.phoneIdToVertical.set(envPhoneId, id);
        }
      }
    }
  }

  private async loadOperationalDataFromSupabase(): Promise<void> {
    if (!this.supabase) return;

    const [settingRes, bookingsRes, messagesRes, handoffsRes] = await Promise.all([
      this.supabase
        .from('system_settings')
        .select('value')
        .eq('key', 'active_vertical')
        .maybeSingle(),
      this.supabase
        .from('bookings')
        .select('*')
        .order('created_at', { ascending: true }),
      this.supabase
        .from('chat_messages')
        .select('*')
        .order('created_at', { ascending: true })
        .limit(500),
      this.supabase
        .from('handoffs')
        .select('*')
        .eq('active', true),
    ]);

    if (settingRes.data?.value?.verticalId) {
      const vId = settingRes.data.value.verticalId as VerticalId;
      if (VERTICAL_IDS.includes(vId)) {
        this.state.activeVertical = vId;
      }
    }

    if (bookingsRes.data) {
      this.state.bookings = bookingsRes.data.map((row) => ({
        id: row.id,
        verticalId: row.tenant_id as VerticalId,
        customerPhone: row.customer_phone,
        customerName: row.customer_name,
        serviceId: row.service_id,
        serviceName: row.service_name,
        resourceId: row.resource_id,
        resourceName: row.resource_name,
        date: row.booking_date,
        timeSlot: row.time_slot,
        pax: Number(row.pax),
        price: Number(row.price),
        status: row.status as 'CONFIRMED' | 'CANCELLED',
        createdAt: row.created_at,
      }));
    }

    if (messagesRes.data) {
      this.state.messages = messagesRes.data.map((row) => {
        const meta = (row.ai_metadata || {}) as Record<string, unknown>;
        return {
          ...meta,
          id: row.id,
          verticalId: row.tenant_id as VerticalId,
          customerPhone: row.customer_phone,
          customerName: row.customer_name,
          sender: row.sender as ChatMessage['sender'],
          text: row.text,
          timestamp: row.created_at,
        } as ChatMessage;
      });
    }

    if (handoffsRes.data) {
      const handoffsMap: Record<string, HandoffRecord> = {};
      for (const row of handoffsRes.data) {
        handoffsMap[row.customer_phone] = {
          phone: row.customer_phone,
          active: Boolean(row.active),
          expiresAt: row.expires_at,
          reason: row.reason,
        };
      }
      this.state.handoffs = handoffsMap;
    }
  }

  public getState(): PersistedState {
    return this.state;
  }

  public getConfig(verticalId?: VerticalId): VerticalConfig {
    const targetId = verticalId || this.state.activeVertical;
    return this.configsCache[targetId] || this.loadLocalConfigFile(targetId);
  }

  public resolveVerticalByPhoneNumberId(phoneNumberId?: string): VerticalId {
    if (phoneNumberId && this.phoneIdToVertical.has(phoneNumberId)) {
      return this.phoneIdToVertical.get(phoneNumberId)!;
    }
    return this.state.activeVertical;
  }

  public setActiveVertical(verticalId: VerticalId): VerticalConfig {
    this.state.activeVertical = verticalId;
    this.writeLocalStateFile();

    if (this.driver === 'SUPABASE' && this.supabase) {
      void this.supabase
        .from('system_settings')
        .upsert({
          key: 'active_vertical',
          value: { verticalId },
          updated_at: new Date().toISOString(),
        })
        .then(({ error }) => {
          if (error) console.error('[SUPABASE SETTINGS ERR]', error.message);
        });
    }

    return this.getConfig(verticalId);
  }

  public persistFullState(): void {
    this.writeLocalStateFile();

    if (this.driver !== 'SUPABASE' || !this.supabase) return;

    // Sincronización incremental de últimas reservas, mensajes y handoffs activos
    const recentBookings = this.state.bookings.slice(-50);
    if (recentBookings.length > 0) {
      const bookingRows = recentBookings.map((b) => {
        const cfg = this.getConfig(b.verticalId);
        return {
          id: b.id,
          tenant_id: b.verticalId,
          customer_phone: b.customerPhone,
          customer_name: b.customerName,
          service_id: b.serviceId,
          service_name: b.serviceName,
          resource_id: b.resourceId,
          resource_name: b.resourceName,
          booking_date: b.date,
          time_slot: b.timeSlot,
          pax: b.pax,
          price: b.price,
          slot_mode: cfg.mode,
          status: b.status,
          created_at: b.createdAt,
        };
      });

      void this.supabase
        .from('bookings')
        .upsert(bookingRows, { onConflict: 'id' })
        .then(({ error }) => {
          if (error) console.error('[SUPABASE BOOKINGS SYNC ERR]', error.message);
        });
    }

    const recentMessages = this.state.messages.slice(-50);
    if (recentMessages.length > 0) {
      const msgRows = recentMessages.map((m) => {
        const { id, verticalId, customerPhone, customerName, sender, text, timestamp, ...aiMetadata } =
          m as ChatMessage & Record<string, unknown>;
        return {
          id,
          tenant_id: verticalId,
          customer_phone: customerPhone,
          customer_name: customerName,
          sender,
          text,
          ai_metadata: aiMetadata,
          created_at: timestamp,
        };
      });

      void this.supabase
        .from('chat_messages')
        .upsert(msgRows, { onConflict: 'id' })
        .then(({ error }) => {
          if (error) console.error('[SUPABASE MESSAGES SYNC ERR]', error.message);
        });
    }

    const activeHandoffs = Object.values(this.state.handoffs);
    if (activeHandoffs.length > 0) {
      const handoffRows = activeHandoffs.map((h) => ({
        tenant_id: this.state.activeVertical,
        customer_phone: h.phone,
        active: h.active,
        expires_at: h.expiresAt,
        reason: h.reason,
        updated_at: new Date().toISOString(),
      }));

      void this.supabase
        .from('handoffs')
        .upsert(handoffRows, { onConflict: 'tenant_id,customer_phone' })
        .then(({ error }) => {
          if (error) console.error('[SUPABASE HANDOFFS SYNC ERR]', error.message);
        });
    }
  }

  private writeLocalStateFile(): void {
    try {
      const dir = path.dirname(this.stateFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.stateFilePath, JSON.stringify(this.state, null, 2), 'utf-8');
    } catch (err) {
      console.error('[LOCAL STATE WRITE ERR]', err);
    }
  }
}