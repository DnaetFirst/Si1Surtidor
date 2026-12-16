import { Body, Controller, Get, Param, ParseIntPipe, Post, Req, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthRequest, RequestContext } from '../../../../shared/domain/context';
import { Public, RequirePermissions, SkipCsrf } from '../../../security/auth/presentation/decorators';
import { N8nIntegrationService } from '../application/service';
import { N8nOrderCallbackDto } from './dto';
import { N8nApiKeyGuard } from './n8n-api-key.guard';

@ApiTags('Integraciones · n8n')
@Controller('integraciones/n8n')
export class N8nIntegrationController {
  constructor(private readonly service: N8nIntegrationService) {}

  @Get('estado')
  @ApiCookieAuth()
  @RequirePermissions('ordenes.ver', 'ordenes.gestionar', 'notificaciones.ver', 'notificaciones.gestionar')
  @ApiOperation({ summary: 'Consultar estado de configuración de la integración con n8n.' })
  estado() {
    return this.service.getStatus();
  }

  @Post('ordenes/:id/enviar')
  @ApiCookieAuth()
  @RequirePermissions('ordenes.editar', 'ordenes.gestionar')
  @ApiOperation({ summary: 'Enviar manualmente una orden de compra pendiente al flujo de automatización n8n.' })
  enviarOrden(@Param('id', ParseIntPipe) id: number, @Req() req: AuthRequest) {
    return this.service.triggerPurchaseOrder(id, req);
  }

  @Post('callback')
  @Public()
  @SkipCsrf()
  @UseGuards(N8nApiKeyGuard)
  @ApiHeader({ name: 'x-api-key', required: true, description: 'Clave configurada en N8N_API_KEY' })
  @ApiOperation({ summary: 'Callback seguro desde n8n para aprobar o anular una orden de compra pendiente.' })
  callback(@Body() dto: N8nOrderCallbackDto, @Req() req: RequestContext) {
    return this.service.handleOrderCallback(dto, req);
  }
}

