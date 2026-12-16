export type N8nCallbackAction = 'APROBAR' | 'ANULAR';

export interface N8nIntegrationStatus {
  configured: boolean;
  webhookConfigured: boolean;
  apiKeyConfigured: boolean;
  secretConfigured: boolean;
}

export interface N8nOrderSummary {
  id: number;
  codigo: string;
  estado: 'PENDIENTE' | 'APROBADA' | 'RECIBIDA' | 'ANULADA';
  motivo: string;
  cantidad: number;
  fecha: string;
  hora: string;
  idProveedor: number | null;
  proveedorNombre: string | null;
  proveedorCorreo: string | null;
  idSucursal: number;
  sucursalNombre: string;
  ciUsuario: string;
  usuarioNombre: string;
  detalles: Array<{
    idProducto: number;
    productoNombre: string;
    cantidad: number;
  }>;
}

export interface N8nOrderCallbackCommand {
  ordenId?: number;
  codigo?: string;
  accion: N8nCallbackAction;
  motivo?: string;
  aprobadoPor?: string;
}

export interface N8nOrderCallbackResult {
  ok: boolean;
  ordenId: number;
  codigo: string;
  estadoAnterior: string;
  estadoActual: 'APROBADA' | 'ANULADA';
  motivo: string;
  procesadoPor: string;
  procesadoEn: string;
}

export interface N8nTriggerOrderResult {
  dispatched: boolean;
  eventId: string;
  statusCode?: number;
  message: string;
  orden: {
    id: number;
    codigo: string;
    estado: string;
  };
}

