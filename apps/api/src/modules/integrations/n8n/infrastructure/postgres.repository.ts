import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { UnitOfWork } from '../../../../shared/domain/context';
import { database } from '../../../../shared/infrastructure/persistence/transaction';
import { N8nOrderSummary } from '../domain/models';
import { N8nIntegrationRepository } from '../domain/repository';

@Injectable()
export class PostgresN8nIntegrationRepository extends N8nIntegrationRepository {
  constructor(
    private readonly db: DataSource,
    private readonly uow: UnitOfWork,
  ) {
    super();
  }

  async findOrderByIdOrCode(ordenId?: number, codigo?: string): Promise<N8nOrderSummary | null> {
    const whereClause = ordenId ? 'o.id = $1' : 'lower(o.codigo) = lower($1)';
    const param = ordenId ?? (codigo || '').trim();

    const rows = await this.db.query(
      `SELECT o.id, o.codigo, o.estado, o.motivo, o.cantidad, o.fecha, o.hora,
              o.id_proveedor AS "idProveedor",
              p.nombre AS "proveedorNombre",
              p.correo AS "proveedorCorreo",
              o.id_sucursal AS "idSucursal",
              s.nombre AS "sucursalNombre",
              o.ci_usuario AS "ciUsuario",
              u.nombre AS "usuarioNombre"
       FROM orden_compra o
       LEFT JOIN proveedor p ON p.id = o.id_proveedor
       JOIN sucursal s ON s.id = o.id_sucursal
       JOIN usuario u ON u.ci = o.ci_usuario
       WHERE ${whereClause}`,
      [param],
    );
    if (!rows.length) return null;

    const row = rows[0];
    const details = await this.db.query(
      `SELECT d.id_producto AS "idProducto",
              pr.nombre AS "productoNombre",
              d.cantidad
       FROM detalle_orden_compra d
       JOIN producto pr ON pr.id = d.id_producto
       WHERE d.id_orden_compra = $1
       ORDER BY d.id ASC`,
      [row.id],
    );

    return {
      id: Number(row.id),
      codigo: row.codigo,
      estado: row.estado,
      motivo: row.motivo || '',
      cantidad: Number(row.cantidad || 0),
      fecha: row.fecha instanceof Date ? row.fecha.toISOString().split('T')[0] : String(row.fecha),
      hora: String(row.hora || '').slice(0, 8),
      idProveedor: row.idProveedor ? Number(row.idProveedor) : null,
      proveedorNombre: row.proveedorNombre || null,
      proveedorCorreo: row.proveedorCorreo || null,
      idSucursal: Number(row.idSucursal),
      sucursalNombre: row.sucursalNombre,
      ciUsuario: row.ciUsuario,
      usuarioNombre: row.usuarioNombre,
      detalles: details.map((d: any) => ({
        idProducto: Number(d.idProducto),
        productoNombre: d.productoNombre,
        cantidad: Number(d.cantidad),
      })),
    };
  }

  async applyOrderDecision(input: {
    orderId: number;
    nextStatus: 'APROBADA' | 'ANULADA';
    motivo: string;
    actorLabel: string;
    ip: string | null;
    endpoint: string;
  }): Promise<void> {
    await this.uow.transaction(async tx => {
      const executor = database(this.db, tx);
      await executor.query(
        `UPDATE orden_compra
         SET estado = $2,
             motivo = $3,
             updated_at = now()
         WHERE id = $1`,
        [input.orderId, input.nextStatus, input.motivo],
      );

      const action = input.nextStatus === 'APROBADA' ? 'ordenes.n8n_aprobar' : 'ordenes.n8n_anular';
      await executor.query(
        `INSERT INTO bitacora(usuario_ci, usuario_nombre, identidad, accion, resultado, fecha, ip, endpoint, entidad)
         VALUES(NULL, $1, 'n8n-webhook', $2, 'SUCCESS', now(), $3, $4, 'orden_compra')`,
        [`n8n (${input.actorLabel})`.slice(0, 100), action, input.ip, input.endpoint],
      );
    });
  }
}

