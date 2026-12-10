export type VerticalId = 'barberia' | 'salon-belleza' | 'turismo';

export type LeadTemperature = 'FRIO' | 'TIBIO' | 'CALIENTE';

export type AgentId =
  | 'AGENTE_0_GATEKEEPER'
  | 'AGENTE_1_RESERVAS'
  | 'AGENTE_2_CLOSER'
  | 'AGENTE_3_BANT_ASYNC'
  | 'FALLBACK_REGLAS';

export type ApiKeyAlias =
  | 'KEY_ROUTER'
  | 'KEY_BOOKING'
  | 'KEY_CLOSER'
  | 'KEY_BANT'
  | 'KEY_MASTER_FALLBACK'
  | 'LOCAL_ZERO_TOKEN';

export interface BantEvaluation {
  budget: string | number | boolean;
  authority: string | number | boolean;
  need: string | number | boolean;
  timeline: string | number | boolean;
  score: number;
  temperature: LeadTemperature;
  executiveSummary?: string;
  reason?: string;
}

export interface TokenUsageMetrics {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface ResourceItem {
  id: string;
  name: string;
  role: string;
  avatar: string;
  dailyCapacity?: number;
  departureTime?: string;
}

export interface ServiceItem {
  id: string;
  name: string;
  durationMinutes: number;
  price: number;
  description: string;
}

export interface VerticalConfig {
  id: VerticalId;
  businessName: string;
  category: 'BARBERSHOP' | 'BEAUTY_SALON' | 'TOURISM_AGENCY';
  city: string;
  currency: string;
  mode: 'SPECIALIST_SLOTS' | 'DAILY_CAPACITY';
  openHour: string;
  closeHour: string;
  slotIntervalMinutes: number;
  resources: ResourceItem[];
  services: ServiceItem[];
  greeting: string;
}

export interface Booking {
  id: string;
  verticalId: VerticalId;
  customerPhone: string;
  customerName: string;
  serviceId: string;
  serviceName: string;
  resourceId: string;
  resourceName: string;
  date: string;
  timeSlot: string;
  pax: number;
  price: number;
  status: 'CONFIRMED' | 'CANCELLED';
  createdAt: string;
}

export interface SlotStatus {
  timeSlot: string;
  resourceId: string;
  resourceName: string;
  available: boolean;
  remainingCapacity: number;
  totalCapacity: number;
  booking?: Booking;
}

export interface ChatMessage {
  id: string;
  verticalId: VerticalId;
  customerPhone: string;
  customerName: string;
  sender: 'CUSTOMER' | 'BOT' | 'HUMAN_AGENT';
  text: string;
  intent?: string;
  confidence?: number;
  engineUsed?: 'GEMINI_2_5_FLASH' | 'DETERMINISTIC_RULES' | 'SECURITY_GUARDRAIL';
  entities?: Record<string, string | number | undefined>;
  leadScore?: number;
  leadTemperature?: LeadTemperature;
  bant?: BantEvaluation;
  tokenUsage?: TokenUsageMetrics;
  agentUsed?: AgentId;
  apiKeyAlias?: ApiKeyAlias;
  bantEvaluatedBy?: AgentId;
  handoffSummary?: string;
  missingFields?: string[];
  timestamp: string;
}

export interface HandoffRecord {
  verticalId?: VerticalId;
  phone: string;
  active: boolean;
  expiresAt: string;
  reason: string;
}

export interface ConversationSummary {
  customerPhone: string;
  customerName: string;
  lastMessage: string;
  lastSender: 'CUSTOMER' | 'BOT' | 'HUMAN_AGENT';
  lastTimestamp: string;
  messageCount: number;
  leadScore?: number;
  leadTemperature?: LeadTemperature;
  handoffActive: boolean;
  handoffReason?: string;
}

export interface DashboardSnapshot {
  activeVertical: VerticalId;
  config: VerticalConfig;
  date: string;
  kpis: {
    confirmedBookings: number;
    estimatedRevenueSoles: number;
    occupancyRate: number;
    activeHandoffsCount: number;
    activeConversationsCount?: number;
    aiAutomationRate: number;
  };
  schedule: SlotStatus[];
  bookings: Booking[];
  messages: ChatMessage[];
  conversations?: ConversationSummary[];
  handoffs: HandoffRecord[];
  whatsappDriver: 'CLOUD_API' | 'EVOLUTION';
}

export interface WhatsAppConnectionStatus {
  driver: 'CLOUD_API' | 'EVOLUTION';
  connected: boolean;
  instanceName: string;
  qrBase64?: string;
  webhookUrl: string;
  lastChecked: string;
}