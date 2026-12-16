import { Injectable, Logger } from '@nestjs/common';
import { createHmac, randomUUID } from 'node:crypto';
import { N8nDispatchResult, N8nEventPayload, N8nWebhookDispatcher } from '../../domain/n8n';

@Injectable()
export class HttpN8nWebhookDispatcher extends N8nWebhookDispatcher {
  private readonly logger = new Logger(HttpN8nWebhookDispatcher.name);

  private get webhookUrl(): string {
    return (process.env.N8N_WEBHOOK_URL || '').trim();
  }

  private get webhookSecret(): string {
    return (process.env.N8N_WEBHOOK_SECRET || '').trim();
  }

  isConfigured(): boolean {
    return /^https?:\/\/.+/i.test(this.webhookUrl);
  }

  isSignatureConfigured(): boolean {
    return this.webhookSecret.length > 0;
  }

  dispatchEventAsync(payload: N8nEventPayload): void {
    if (!this.isConfigured()) return;
    setImmediate(() => {
      void this.dispatchEvent(payload).catch(err =>
        this.logger.warn(`Error enviando evento "${payload.event}" a n8n: ${err instanceof Error ? err.message : err}`),
      );
    });
  }

  async dispatchEvent(payload: N8nEventPayload): Promise<N8nDispatchResult> {
    const eventId = payload.eventId || randomUUID();
    if (!this.isConfigured()) {
      return {
        dispatched: false,
        eventId,
        message: 'N8N_WEBHOOK_URL no está configurado en el servidor.',
      };
    }

    const envelope = {
      eventId,
      event: payload.event,
      source: 'Si1Surtidor',
      occurredAt: payload.occurredAt || new Date().toISOString(),
      data: payload.data,
    };

    const body = JSON.stringify(envelope);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Source': 'Si1Surtidor',
      'X-N8n-Event': payload.event,
      'X-N8n-Event-Id': eventId,
    };

    if (this.webhookSecret) {
      const signature = createHmac('sha256', this.webhookSecret).update(body).digest('hex');
      headers['X-N8n-Signature'] = `sha256=${signature}`;
    }

    try {
      const response = await fetch(this.webhookUrl, {
        method: 'POST',
        headers,
        body,
        signal: AbortSignal.timeout(5000),
      });

      if (!response.ok) {
        const text = await response.text().catch(() => '');
        this.logger.warn(`n8n respondió ${response.status} para evento "${payload.event}": ${text.slice(0, 200)}`);
        return {
          dispatched: false,
          eventId,
          statusCode: response.status,
          message: `n8n respondió con código HTTP ${response.status}.`,
        };
      }

      return {
        dispatched: true,
        eventId,
        statusCode: response.status,
        message: 'Evento enviado correctamente a n8n.',
      };
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      this.logger.warn(`No se pudo conectar con n8n para "${payload.event}": ${detail}`);
      return {
        dispatched: false,
        eventId,
        message: `No se pudo contactar al webhook de n8n: ${detail}`,
      };
    }
  }
}

