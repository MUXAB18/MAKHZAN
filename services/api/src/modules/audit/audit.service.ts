import { Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@makhzan/database';
import { PrismaService } from '../../database/prisma.service.js';

export interface AuditEntry {
  actorId?: string | null;
  /** The business the event belongs to, for per-business history. */
  businessId?: string | null;
  /** Dotted verb, e.g. `auth.login`. */
  action: string;
  entityType: string;
  entityId: string;
  /** Never put secrets, tokens, passwords or full request bodies here. */
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Writes inside the caller's transaction when given one, so the audit row commits atomically. */
  async record(entry: AuditEntry, tx?: Prisma.TransactionClient): Promise<void> {
    await (tx ?? this.prisma).auditLog.create({
      data: {
        actorId: entry.actorId ?? null,
        businessId: entry.businessId ?? null,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        metadata: entry.metadata,
        ipAddress: entry.ipAddress ?? null,
      },
    });
  }

  /** For events outside a transaction: an audit failure must not break the user's request. */
  async recordSafe(entry: AuditEntry): Promise<void> {
    try {
      await this.record(entry);
    } catch (error) {
      this.logger.error(
        `Failed to write audit log "${entry.action}"`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
