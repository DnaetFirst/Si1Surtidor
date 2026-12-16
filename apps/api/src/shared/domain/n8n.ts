export type N8nEventName =
  | 'orden_compra.creada'
  | 'orden_compra.revision_solicitada'
  | 'orden_compra.estado_actualizado'
  | 'inventario.stock_minimo';

export interface N8nEventPayload {
  event: N8nEventName;
  eventId?: string;
  occurredAt?: string;
  data: Record<string, unknown>;
}

export interface N8nDispatchResult {
  dispatched: boolean;
  eventId: string;
  statusCode?: number;
  message: string;
}

export abstract class N8nWebhookDispatcher {
  abstract isConfigured(): boolean;
  abstract isSignatureConfigured(): boolean;
  abstract dispatchEvent(payload: N8nEventPayload): Promise<N8nDispatchResult>;
  abstract dispatchEventAsync(payload: N8nEventPayload): void;
}

