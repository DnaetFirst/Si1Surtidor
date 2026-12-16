import { Module } from '@nestjs/common';
import { N8nIntegrationService } from './application/service';
import { N8nIntegrationRepository } from './domain/repository';
import { PostgresN8nIntegrationRepository } from './infrastructure/postgres.repository';
import { N8nIntegrationController } from './presentation/controller';
import { N8nApiKeyGuard } from './presentation/n8n-api-key.guard';

@Module({
  controllers: [N8nIntegrationController],
  providers: [
    N8nIntegrationService,
    N8nApiKeyGuard,
    {
      provide: N8nIntegrationRepository,
      useClass: PostgresN8nIntegrationRepository,
    },
  ],
  exports: [N8nIntegrationService],
})
export class N8nIntegrationModule {}

