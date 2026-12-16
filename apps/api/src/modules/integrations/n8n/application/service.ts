import { Injectable } from '@nestjs/common';
import { AdministrativeTransaction, AuthRequest, RequestContext } from '../../../../shared/domain/context';
import { BadRequestException, ConflictException, NotFoundException } from '../../../../shared/domain/errors';
import { N8nWebhookDispatcher } from '../../../../shared/domain/n8n';
import {
  N8nIntegrationStatus,
  N8nOrderCallbackCommand,
  N8nOrderCallbackResult,
  N8nTriggerOrderResult,
} from '../domain/models';
import { N8nIntegrationRepository } from '../domain/repository';

@Injectable()
export class N8nIntegrationService {
  constructor(
    private readonly repository: N8nIntegrationRepository,
    private readonly n8n: N8nWebhookDispatcher,
    private readonly transactions: AdministrativeTransaction,
  ) {}

  getStatus(): N8nIntegrationStatus {
    const webhookConfigured = this.n8n.isConfigured();
    const apiKeyConfigured = (process.env.N8N_API_KEY || '').trim().length > 0;
    const secretConfigured = this.n8n.isSignatureConfigured();

    return {
      configured: webhookConfigured && apiKeyConfigured,
      webhookConfigured,
      apiKeyConfigured,
      secretConfigured,
    };
  }

  async triggerPurchaseOrder(orderId: number, req: AuthRequest): Promise<N8nTriggerOrderResult> {
    const order = await this.repository.findOrderByIdOrCode(orderId);
    if (!order) {
      throw new NotFoundException('Orden de compra no encontrada.');
    }
    if (order.estado !== 'PENDIENTE') {
      throw new ConflictException('Solo se pueden enviar a automatización n8n las órdenes en estado PENDIENTE.');
    }

    const result = await this.n8n.dispatchEvent({
      event: 'orden_compra.revision_solicitada',
      data: {
        orden: order,
        solicitadoPor: {
          ci: req.user.ci,
          nombre: req.user.nombre,
          correo: req.user.correo,
        },
        callbackEndpoint: '/api/integraciones/n8n/callback',
      },
    });

    await this.transactions.mutation(req, 'ordenes.enviar_n8n', 'orden_compra', async () => order.id);

    return {
      dispatched: result.dispatched,
      eventId: result.eventId,
      statusCode: result.statusCode,
      message: result.message,
      orden: {
        id: order.id,
        codigo: order.codigo,
        estado: order.estado,
      },
    };
  }

  async handleOrderCallback(cmd: N8nOrderCallbackCommand, req: RequestContext): Promise<N8nOrderCallbackResult> {
    if (!cmd.ordenId && !cmd.codigo) {
      throw new BadRequestException('Debes indicar ordenId o codigo de la orden de compra.');
    }

    const order = await this.repository.findOrderByIdOrCode(cmd.ordenId, cmd.codigo);
    if (!order) {
      throw new NotFoundException('Orden de compra no encontrada.');
    }
    if (order.estado !== 'PENDIENTE') {
      throw new ConflictException(`La orden ${order.codigo} ya está en estado ${order.estado} y no puede procesarse por callback.`);
    }

    const nextStatus = cmd.accion === 'APROBAR' ? 'APROBADA' : 'ANULADA';
    const actorLabel = (cmd.aprobadoPor || 'Flujo n8n').trim().slice(0, 80);
    const updatedMotivo = cmd.motivo?.trim()
      ? cmd.motivo.trim().slice(0, 255)
      : order.motivo || (nextStatus === 'APROBADA' ? `Aprobada automáticamente vía n8n (${actorLabel})` : `Anulada vía n8n (${actorLabel})`);

    const rawIp = req.ip || req.socket?.remoteAddress || null;
    const endpoint = `${req.method} ${req.originalUrl.split('?')[0]}`;

    await this.repository.applyOrderDecision({
      orderId: order.id,
      nextStatus,
      motivo: updatedMotivo,
      actorLabel,
      ip: rawIp,
      endpoint,
    });

    return {
      ok: true,
      ordenId: order.id,
      codigo: order.codigo,
      estadoAnterior: order.estado,
      estadoActual: nextStatus,
      motivo: updatedMotivo,
      procesadoPor: actorLabel,
      procesadoEn: new Date().toISOString(),
    };
  }
}

