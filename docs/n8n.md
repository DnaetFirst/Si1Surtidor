# Orquestación de Alertas y Órdenes de Compra con n8n

## Arquitectura de la Integración

**Si1Surtidor** se comunica con **n8n** mediante una arquitectura orientada a eventos con autenticación bidireccional:

1. **Eventos salientes (Si1Surtidor → n8n):**
   - `orden_compra.creada`: Se dispara automáticamente al registrar una nueva orden de compra (`PENDIENTE`).
   - `orden_compra.revision_solicitada`: Se dispara manualmente desde **Compras → Órdenes de Compra → Enviar a n8n**.
   - `orden_compra.estado_actualizado`: Se dispara al cambiar el estado de una orden.
   - `inventario.stock_minimo`: Se dispara cuando el trigger `trg_verificar_stock_minimo` genera una alerta de stock bajo.
   - Cada petición `POST` hacia `N8N_WEBHOOK_URL` incluye las cabeceras `X-N8n-Event`, `X-N8n-Event-Id` y la firma HMAC-SHA256 en `X-N8n-Signature` generada con `N8N_WEBHOOK_SECRET`.

2. **Callback entrante (n8n → Si1Surtidor):**
   - Endpoint: `POST /api/integraciones/n8n/callback`
   - Seguridad: Validado por `N8nApiKeyGuard` comparando `x-api-key` contra `N8N_API_KEY` en tiempo constante (`timingSafeEqual`).
   - Cuerpo JSON esperado:
     ```json
     {
       "ordenId": 1,
       "accion": "APROBAR",
       "aprobadoPor": "Gerente General (Telegram)",
       "motivo": "Aprobada desde n8n"
     }
     ```
   - Efecto: Cambia el estado de la orden `PENDIENTE` a `APROBADA` o `ANULADA` dentro de una transacción e inserta el registro en la tabla inmutable `bitacora`.

## Configuración en `.env`

```env
N8N_WEBHOOK_URL=https://tu-instancia-n8n/webhook/si1surtidor-eventos
N8N_WEBHOOK_SECRET=clave-secreta-para-firma-hmac
N8N_API_KEY=clave-api-compartida-con-n8n
```

## Plantilla importable

Importa el archivo [n8n-workflow-ordenes-stock.json](../infrastructure/n8n-workflow-ordenes-stock.json) directamente en **n8n** (*Workflows → Import from File*).

