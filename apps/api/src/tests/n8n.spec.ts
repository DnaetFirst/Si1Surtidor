import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ExecutionContext } from '@nestjs/common';
import { N8nApiKeyGuard } from '../modules/integrations/n8n/presentation/n8n-api-key.guard';
import { N8nIntegrationService } from '../modules/integrations/n8n/application/service';
import { DomainError } from '../shared/domain/errors';
import { N8nDispatchResult, N8nEventPayload, N8nWebhookDispatcher } from '../shared/domain/n8n';
import { AdministrativeTransaction, AuthRequest, RequestContext } from '../shared/domain/context';
import { N8nIntegrationRepository } from '../modules/integrations/n8n/domain/repository';
import { N8nOrderSummary } from '../modules/integrations/n8n/domain/models';

function mockContext(headers: Record<string, string | undefined>): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ headers }),
    }),
  } as unknown as ExecutionContext;
}

test('N8nApiKeyGuard valida x-api-key en tiempo constante', () => {
  const prev = process.env.N8N_API_KEY;
  try {
    process.env.N8N_API_KEY = 'super-secret-n8n-key-123';
    const guard = new N8nApiKeyGuard();

    assert.equal(guard.canActivate(mockContext({ 'x-api-key': 'super-secret-n8n-key-123' })), true);
    assert.throws(() => guard.canActivate(mockContext({})), /x-api-key/);
    assert.throws(() => guard.canActivate(mockContext({ 'x-api-key': 'wrong-key' })), /inválida/);

    process.env.N8N_API_KEY = '';
    assert.throws(() => guard.canActivate(mockContext({ 'x-api-key': 'super-secret-n8n-key-123' })), /configurada/);
  } finally {
    process.env.N8N_API_KEY = prev;
  }
});

test('N8nIntegrationService procesa callback APROBAR y rechaza órdenes no pendientes', async () => {
  const applied: Array<{ orderId: number; nextStatus: string; motivo: string }> = [];
  let currentOrder: N8nOrderSummary = {
    id: 10,
    codigo: 'OC-00010',
    estado: 'PENDIENTE',
    motivo: 'Reposición automática',
    cantidad: 100,
    fecha: '2026-12-15',
    hora: '18:00:00',
    idProveedor: 1,
    proveedorNombre: 'Proveedor Test',
    proveedorCorreo: 'prov@test.com',
    idSucursal: 1,
    sucursalNombre: 'Sucursal Central',
    ciUsuario: '123456',
    usuarioNombre: 'Admin',
    detalles: [{ idProducto: 1, productoNombre: 'Gasolina Especial', cantidad: 100 }],
  };

  const repo: N8nIntegrationRepository = {
    findOrderByIdOrCode: async () => currentOrder,
    applyOrderDecision: async input => {
      applied.push({ orderId: input.orderId, nextStatus: input.nextStatus, motivo: input.motivo });
      currentOrder = { ...currentOrder, estado: input.nextStatus };
    },
  };

  const dispatcher: N8nWebhookDispatcher = {
    isConfigured: () => false,
    isSignatureConfigured: () => false,
    dispatchEvent: async (payload: N8nEventPayload): Promise<N8nDispatchResult> => ({
      dispatched: true,
      eventId: 'evt-1',
      statusCode: 200,
      message: `ok:${payload.event}`,
    }),
    dispatchEventAsync: () => {},
  };

  const tx: AdministrativeTransaction = {
    mutation: async <T>(_req: AuthRequest, _action: string, _entity: string, work: any): Promise<T> => work({} as any),
  };

  const service = new N8nIntegrationService(repo, dispatcher, tx);
  const req: RequestContext = { method: 'POST', path: '/integraciones/n8n/callback', originalUrl: '/api/integraciones/n8n/callback', ip: '127.0.0.1' };

  const res = await service.handleOrderCallback({ ordenId: 10, accion: 'APROBAR', aprobadoPor: 'Telegram' }, req);
  assert.equal(res.estadoActual, 'APROBADA');
  assert.equal(applied.length, 1);

  await assert.rejects(
    () => service.handleOrderCallback({ ordenId: 10, accion: 'ANULAR' }, req),
    (e: unknown) => e instanceof DomainError && e.statusCode === 409,
  );
});

