import { Injectable, Logger } from '@nestjs/common';
import type { HealthStatus } from '@makhzan/shared';
import { PrismaService } from '../../database/prisma.service.js';

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(private readonly prisma: PrismaService) {}

  async check(): Promise<HealthStatus> {
    const database = await this.isDatabaseUp();
    return {
      status: database ? 'ok' : 'degraded',
      database: database ? 'up' : 'down',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }

  private async isDatabaseUp(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch (error) {
      this.logger.warn(`Database health check failed: ${String(error)}`);
      return false;
    }
  }
}
