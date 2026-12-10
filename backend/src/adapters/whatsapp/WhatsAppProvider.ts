export interface InteractiveButton {
  id: string;
  title: string;
}

export interface InteractiveListRow {
  id: string;
  title: string;
  description?: string;
}

export interface WhatsAppConnectionStatus {
  driver: 'CLOUD_API' | 'EVOLUTION';
  connected: boolean;
  instanceName: string;
  qrBase64?: string;
  webhookUrl: string;
  lastChecked: string;
}

export interface WhatsAppProvider {
  getDriverName(): 'CLOUD_API' | 'EVOLUTION';
  sendText(to: string, text: string): Promise<{ delivered: boolean; messageId: string }>;
  sendButtons(
    to: string,
    bodyText: string,
    buttons: InteractiveButton[]
  ): Promise<{ delivered: boolean; messageId: string }>;
  sendList(
    to: string,
    bodyText: string,
    buttonText: string,
    rows: InteractiveListRow[]
  ): Promise<{ delivered: boolean; messageId: string }>;
  getStatusAndQr(): Promise<WhatsAppConnectionStatus>;
}