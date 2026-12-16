import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, timingSafeEqual } from 'node:crypto';
import { Request } from 'express';

function sha256(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

@Injectable()
export class N8nApiKeyGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const expected = (process.env.N8N_API_KEY || '').trim();
    if (!expected) {
      throw new ForbiddenException('La integración con n8n no tiene N8N_API_KEY configurada en el servidor.');
    }

    const req = ctx.switchToHttp().getRequest<Request>();
    const header = req.headers['x-api-key'];
    const provided = typeof header === 'string' ? header.trim() : '';

    if (!provided) {
      throw new UnauthorizedException('Falta la cabecera x-api-key.');
    }

    if (!timingSafeEqual(sha256(expected), sha256(provided))) {
      throw new UnauthorizedException('API Key de n8n inválida.');
    }

    return true;
  }
}

