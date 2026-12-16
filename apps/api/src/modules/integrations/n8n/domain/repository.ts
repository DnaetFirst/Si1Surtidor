import { N8nOrderSummary } from './models';

export abstract class N8nIntegrationRepository {
  abstract findOrderByIdOrCode(ordenId?: number, codigo?: string): Promise<N8nOrderSummary | null>;
  abstract applyOrderDecision(input: {
    orderId: number;
    nextStatus: 'APROBADA' | 'ANULADA';
    motivo: string;
    actorLabel: string;
    ip: string | null;
    endpoint: string;
  }): Promise<void>;
}

