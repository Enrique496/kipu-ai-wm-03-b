import {
  InteractiveButton,
  InteractiveListRow,
  WhatsAppConnectionStatus,
  WhatsAppProvider,
} from './WhatsAppProvider';

export class CloudApiAdapter implements WhatsAppProvider {
  private accessToken: string;
  private phoneNumberId: string;
  private apiVersion = 'v21.0';

  constructor() {
    this.accessToken = process.env.META_ACCESS_TOKEN || '';
    this.phoneNumberId = process.env.META_PHONE_NUMBER_ID || '';
  }

  getDriverName(): 'CLOUD_API' {
    return 'CLOUD_API';
  }

  private getEndpoint(): string {
    return `https://graph.facebook.com/${this.apiVersion}/${this.phoneNumberId}/messages`;
  }

  private isConfigured(): boolean {
    return (
      Boolean(this.accessToken) &&
      !this.accessToken.startsWith('EAAGm0PX4ZCpsBA...') &&
      Boolean(this.phoneNumberId)
    );
  }

  async sendText(to: string, text: string): Promise<{ delivered: boolean; messageId: string }> {
    if (!this.isConfigured()) {
      return { delivered: true, messageId: `sim-meta-${Date.now()}` };
    }

    try {
      const response = await fetch(this.getEndpoint(), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to,
          type: 'text',
          text: { preview_url: false, body: text },
        }),
      });
      const data = (await response.json()) as { messages?: Array<{ id: string }> };
      return {
        delivered: response.ok,
        messageId: data.messages?.[0]?.id || `meta-${Date.now()}`,
      };
    } catch {
      return { delivered: false, messageId: `err-meta-${Date.now()}` };
    }
  }

  async sendButtons(
    to: string,
    bodyText: string,
    buttons: InteractiveButton[]
  ): Promise<{ delivered: boolean; messageId: string }> {
    if (!this.isConfigured()) {
      return { delivered: true, messageId: `sim-meta-btn-${Date.now()}` };
    }

    try {
      const response = await fetch(this.getEndpoint(), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to,
          type: 'interactive',
          interactive: {
            type: 'button',
            body: { text: bodyText },
            action: {
              buttons: buttons.slice(0, 3).map((b) => ({
                type: 'reply',
                reply: { id: b.id, title: b.title.slice(0, 20) },
              })),
            },
          },
        }),
      });
      const data = (await response.json()) as { messages?: Array<{ id: string }> };
      return {
        delivered: response.ok,
        messageId: data.messages?.[0]?.id || `meta-btn-${Date.now()}`,
      };
    } catch {
      return { delivered: false, messageId: `err-meta-btn-${Date.now()}` };
    }
  }

  async sendList(
    to: string,
    bodyText: string,
    buttonText: string,
    rows: InteractiveListRow[]
  ): Promise<{ delivered: boolean; messageId: string }> {
    if (!this.isConfigured()) {
      return { delivered: true, messageId: `sim-meta-list-${Date.now()}` };
    }

    try {
      const response = await fetch(this.getEndpoint(), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to,
          type: 'interactive',
          interactive: {
            type: 'list',
            body: { text: bodyText },
            action: {
              button: buttonText.slice(0, 20),
              sections: [
                {
                  title: 'Opciones Disponibles',
                  rows: rows.slice(0, 10).map((r) => ({
                    id: r.id,
                    title: r.title.slice(0, 24),
                    description: r.description?.slice(0, 72) || '',
                  })),
                },
              ],
            },
          },
        }),
      });
      const data = (await response.json()) as { messages?: Array<{ id: string }> };
      return {
        delivered: response.ok,
        messageId: data.messages?.[0]?.id || `meta-list-${Date.now()}`,
      };
    } catch {
      return { delivered: false, messageId: `err-meta-list-${Date.now()}` };
    }
  }

  async getStatusAndQr(): Promise<WhatsAppConnectionStatus> {
    return {
      driver: 'CLOUD_API',
      connected: true,
      instanceName: `Meta Cloud API v21.0 (${this.phoneNumberId || 'Sandbox Mode'})`,
      webhookUrl: 'http://localhost:4000/api/webhooks/whatsapp',
      lastChecked: new Date().toISOString(),
    };
  }
}