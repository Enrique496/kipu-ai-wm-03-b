export type VerticalId = 'barberia' | 'salon-belleza' | 'turismo';

export type LeadTemperature = 'FRIO' | 'TIBIO' | 'CALIENTE';

export type EngineSource = 'GEMINI_2_5_FLASH' | 'DETERMINISTIC_RULES' | 'SECURITY_GUARDRAIL';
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
  phoneNumberId?: string;
  resources: ResourceItem[];
  services: ServiceItem[];
  greeting: string;
  nluSystemPrompt: string;
}

export type IntentType =
  | 'GREETING'
  | 'LIST_SERVICES'
  | 'CHECK_AVAILABILITY'
  | 'BOOK_APPOINTMENT'
  | 'CANCEL_APPOINTMENT'
  | 'RECOMMENDATION'
  | 'HUMAN_HANDOFF'
  | 'GENERAL_QUERY';

export interface ExtractedEntities {
  serviceId?: string;
  resourceId?: string;
  timeSlot?: string;
  date?: string;
  pax?: number;
  customerName?: string;
  bookingCode?: string;
}

export interface BantEvaluation {
  budget: string | boolean;
  authority: string | boolean;
  need: string | boolean;
  timeline: string | boolean;
  score: number;
  temperature: LeadTemperature;
  executiveSummary?: string;
}

export interface TokenUsageMetrics {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface ConversationTurn {
  sender: 'CUSTOMER' | 'BOT' | 'HUMAN_AGENT' | string;
  text: string;
  intent?: IntentType;
  entities?: ExtractedEntities;
}

export interface NluResult {
  intent: IntentType;
  confidence: number;
  entities: ExtractedEntities;
  replySuggestion?: string;
  advisoryReply?: string;
  engineUsed: EngineSource;
  bant?: BantEvaluation;
  tokenUsage?: TokenUsageMetrics;
  arcoOptOut?: boolean;
  agentUsed?: AgentId;
  apiKeyAlias?: ApiKeyAlias;
  bantEvaluatedBy?: AgentId;
  handoffSummary?: string;
  missingFields?: string[];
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

export interface ChatMessage {
  id: string;
  verticalId: VerticalId;
  customerPhone: string;
  customerName: string;
  sender: 'CUSTOMER' | 'BOT' | 'HUMAN_AGENT';
  text: string;
  intent?: IntentType;
  confidence?: number;
  engineUsed?: EngineSource;
  entities?: ExtractedEntities;
  leadScore?: number;
  leadTemperature?: LeadTemperature;
  bant?: BantEvaluation;
  tokenUsage?: TokenUsageMetrics;
  timestamp: string;
  agentUsed?: AgentId;
  apiKeyAlias?: ApiKeyAlias;
  bantEvaluatedBy?: AgentId;
  handoffSummary?: string;
  missingFields?: string[];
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

export interface PersistedState {
  activeVertical: VerticalId;
  bookings: Booking[];
  messages: ChatMessage[];
  handoffs: Record<string, HandoffRecord>;
}