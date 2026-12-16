import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class N8nOrderCallbackDto {
  @ApiPropertyOptional({ description: 'ID numérico de la orden de compra', example: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  ordenId?: number;

  @ApiPropertyOptional({ description: 'Código único de la orden de compra', example: 'OC-00001' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  codigo?: string;

  @ApiProperty({ description: 'Acción ejecutada desde el flujo de n8n', enum: ['APROBAR', 'ANULAR'], example: 'APROBAR' })
  @IsEnum(['APROBAR', 'ANULAR'])
  accion!: 'APROBAR' | 'ANULAR';

  @ApiPropertyOptional({ description: 'Motivo u observación registrada por n8n', example: 'Aprobada por Gerente vía Telegram' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  motivo?: string;

  @ApiPropertyOptional({ description: 'Identificador del aprobador en el canal externo', example: 'Gerente General (Telegram)' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  aprobadoPor?: string;
}

