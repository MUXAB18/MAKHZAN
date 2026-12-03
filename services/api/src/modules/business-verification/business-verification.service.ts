import { Injectable } from '@nestjs/common';
import type { Business, Prisma } from '@makhzan/database';
import {
  ApiErrorCode,
  BusinessPermission,
  offsetFor,
  type BusinessDocumentView,
  type BusinessStatus,
  type VerificationQueueItem,
  type VerificationState,
} from '@makhzan/shared';
import type {
  ListDocumentsQuery,
  RegisterDocumentInput,
  VerificationQueueQuery,
} from '@makhzan/validators';
import { ApiException } from '../../common/errors/api-exception.js';
import { Paginated } from '../../common/interceptors/response.interceptor.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';
import type { RequestMeta } from '../auth/request-meta.js';
import { BusinessAccessService } from '../businesses/business-access.service.js';
import { StorageProvider } from '../storage/storage-provider.js';
import { toDocumentView } from './verification.mapper.js';

/**
 * Allowed status transitions. Owners/admins only ever cause `submit`; every other move is an
 * administrator decision. Nothing here (or anywhere) marks a business VERIFIED automatically.
 *
 *   NOT_SUBMITTED ─submit─▶ PENDING_REVIEW ─start-review─▶ UNDER_REVIEW ─approve─▶ VERIFIED
 *   REJECTED ─submit again─▶ PENDING_REVIEW          UNDER_REVIEW ─reject─▶ REJECTED
 *   PENDING_REVIEW ─reject/approve─▶ …               VERIFIED ─suspend─▶ SUSPENDED ─start-review─▶ UNDER_REVIEW
 */
const TRANSITIONS: Record<string, BusinessStatus[]> = {
  submit: ['NOT_SUBMITTED', 'REJECTED'],
  startReview: ['PENDING_REVIEW', 'SUSPENDED'],
  approve: ['PENDING_REVIEW', 'UNDER_REVIEW'],
  reject: ['PENDING_REVIEW', 'UNDER_REVIEW'],
  suspend: ['VERIFIED'],
};

const conflict = (message: string) => new ApiException(409, ApiErrorCode.CONFLICT, message);
const unprocessable = (message: string, details?: unknown) =>
  new ApiException(422, ApiErrorCode.UNPROCESSABLE_ENTITY, message, details);

@Injectable()
export class BusinessVerificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: BusinessAccessService,
    private readonly audit: AuditService,
    private readonly storage: StorageProvider,
  ) {}

  // ───────────────────────────── Owner / admin side ─────────────────────────────

  /** Registers metadata only. The file is uploaded in a later phase via the StorageProvider. */
  async registerDocument(
    user: AuthenticatedUser,
    businessId: string,
    input: RegisterDocumentInput,
    meta: RequestMeta,
  ): Promise<BusinessDocumentView> {
    return this.prisma.$transaction(async (tx) => {
      const { business } = await this.access.requireMember(
        user,
        businessId,
        BusinessPermission.DOCUMENT_MANAGE,
        tx,
      );
      if (business.status === 'SUSPENDED') {
        throw conflict('Documents cannot be added while the business is suspended');
      }
      if (input.issuedAt && input.expiresAt && input.expiresAt <= input.issuedAt) {
        throw unprocessable('The expiry date must be after the issue date');
      }

      const document = await tx.businessDocument.create({
        data: {
          businessId,
          type: input.documentType,
          fileName: input.fileName,
          mimeType: input.mimeType,
          sizeBytes: input.sizeBytes,
          issuedAt: input.issuedAt,
          expiresAt: input.expiresAt,
          storageKey: this.storage.createObjectKey({ businessId }, input.fileName),
          uploadedById: user.id,
        },
      });
      await this.audit.record(
        {
          actorId: user.id,
          businessId,
          action: 'business.document_registered',
          entityType: 'BusinessDocument',
          entityId: document.id,
          metadata: { documentType: input.documentType },
          ipAddress: meta.ipAddress,
        },
        tx,
      );
      return toDocumentView(document);
    });
  }

  async listDocuments(
    user: AuthenticatedUser,
    businessId: string,
    query: ListDocumentsQuery,
  ): Promise<Paginated<BusinessDocumentView>> {
    await this.access.requireReadAccess(user, businessId);
    const where: Prisma.BusinessDocumentWhereInput = {
      businessId,
      ...(query.verificationStatus && { status: query.verificationStatus }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.businessDocument.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: offsetFor(query),
        take: query.pageSize,
      }),
      this.prisma.businessDocument.count({ where }),
    ]);
    return Paginated.of(rows.map(toDocumentView), total, query);
  }

  async state(user: AuthenticatedUser, businessId: string): Promise<VerificationState> {
    const { business } = await this.access.requireReadAccess(user, businessId);
    return this.buildState(business.id);
  }

  /** Owner/admin asks for a review. Requires a profile for the account type and at least one document. */
  async submit(
    user: AuthenticatedUser,
    businessId: string,
    meta: RequestMeta,
  ): Promise<VerificationState> {
    await this.prisma.$transaction(async (tx) => {
      await this.access.lock(tx, businessId);
      const { business } = await this.access.requireMember(
        user,
        businessId,
        BusinessPermission.VERIFICATION_SUBMIT,
        tx,
      );
      this.assertTransition('submit', business.status);

      const missing: string[] = [];
      if ((business.type === 'BUYER' || business.type === 'BOTH') && !business.buyerProfile) {
        missing.push('buyer profile');
      }
      if ((business.type === 'SUPPLIER' || business.type === 'BOTH') && !business.supplierProfile) {
        missing.push('supplier profile');
      }
      if ((await tx.businessDocument.count({ where: { businessId } })) === 0) {
        missing.push('at least one business document');
      }
      if (missing.length > 0) {
        throw unprocessable(`Complete the following before submitting: ${missing.join(', ')}`, {
          missing,
        });
      }

      await tx.business.update({
        where: { id: businessId },
        data: { status: 'PENDING_REVIEW', submittedAt: new Date(), rejectionReason: null },
      });
      await this.audit.record(
        {
          actorId: user.id,
          businessId,
          action: 'verification.submitted',
          entityType: 'Business',
          entityId: businessId,
          metadata: { from: business.status, to: 'PENDING_REVIEW' },
          ipAddress: meta.ipAddress,
        },
        tx,
      );
    });
    return this.buildState(businessId);
  }

  // ───────────────────────────── Platform administrators ─────────────────────────────

  async queue(query: VerificationQueueQuery): Promise<Paginated<VerificationQueueItem>> {
    const where: Prisma.BusinessWhereInput = {
      deletedAt: null,
      status: query.verificationStatus ?? { in: ['PENDING_REVIEW', 'UNDER_REVIEW'] },
      ...(query.search && { legalName: { contains: query.search, mode: 'insensitive' } }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.business.findMany({
        where,
        include: { documents: { select: { status: true } } },
        orderBy: { [query.sortBy]: query.sortOrder },
        skip: offsetFor(query),
        take: query.pageSize,
      }),
      this.prisma.business.count({ where }),
    ]);
    return Paginated.of(
      rows.map((b) => ({
        id: b.id,
        legalName: b.legalName,
        businessType: b.type,
        country: b.country,
        verificationStatus: b.status,
        submittedAt: b.submittedAt?.toISOString() ?? null,
        documentCount: b.documents.length,
        pendingDocumentCount: b.documents.filter((d) => d.status === 'PENDING').length,
      })),
      total,
      query,
    );
  }

  startReview(admin: AuthenticatedUser, businessId: string, meta: RequestMeta) {
    return this.decide(
      admin,
      businessId,
      'startReview',
      'UNDER_REVIEW',
      'verification.review_started',
      meta,
    );
  }

  approve(admin: AuthenticatedUser, businessId: string, meta: RequestMeta) {
    return this.decide(admin, businessId, 'approve', 'VERIFIED', 'verification.approved', meta);
  }

  reject(admin: AuthenticatedUser, businessId: string, reason: string, meta: RequestMeta) {
    return this.decide(
      admin,
      businessId,
      'reject',
      'REJECTED',
      'verification.rejected',
      meta,
      reason,
    );
  }

  suspend(admin: AuthenticatedUser, businessId: string, reason: string, meta: RequestMeta) {
    return this.decide(
      admin,
      businessId,
      'suspend',
      'SUSPENDED',
      'verification.suspended',
      meta,
      reason,
    );
  }

  /** Approve or reject one document. Only PENDING documents can be decided. */
  async reviewDocument(
    admin: AuthenticatedUser,
    documentId: string,
    decision: { approve: true } | { approve: false; reason: string },
    meta: RequestMeta,
  ): Promise<BusinessDocumentView> {
    return this.prisma.$transaction(async (tx) => {
      const document = await tx.businessDocument.findUnique({ where: { id: documentId } });
      if (!document) throw new ApiException(404, ApiErrorCode.NOT_FOUND, 'Document not found');
      await this.access.lock(tx, document.businessId);
      const current = await tx.businessDocument.findUniqueOrThrow({ where: { id: documentId } });
      if (current.status !== 'PENDING') {
        throw conflict(`This document was already ${current.status.toLowerCase()}`);
      }

      const updated = await tx.businessDocument.update({
        where: { id: documentId },
        data: {
          status: decision.approve ? 'APPROVED' : 'REJECTED',
          rejectionReason: decision.approve ? null : decision.reason,
          reviewedById: admin.id,
          reviewedAt: new Date(),
        },
      });
      await this.audit.record(
        {
          actorId: admin.id,
          businessId: document.businessId,
          action: decision.approve
            ? 'verification.document_approved'
            : 'verification.document_rejected',
          entityType: 'BusinessDocument',
          entityId: documentId,
          metadata: decision.approve ? undefined : { reason: decision.reason },
          ipAddress: meta.ipAddress,
        },
        tx,
      );
      return toDocumentView(updated);
    });
  }

  // ───────────────────────────── Internals ─────────────────────────────

  private async decide(
    admin: AuthenticatedUser,
    businessId: string,
    transition: keyof typeof TRANSITIONS,
    to: BusinessStatus,
    action: string,
    meta: RequestMeta,
    reason?: string,
  ): Promise<VerificationState> {
    await this.prisma.$transaction(async (tx) => {
      await this.access.lock(tx, businessId);
      const business = await tx.business.findFirst({
        where: { id: businessId, deletedAt: null },
        include: { documents: { select: { status: true } } },
      });
      if (!business) throw new ApiException(404, ApiErrorCode.NOT_FOUND, 'Business not found');
      this.assertTransition(transition, business.status);

      if (transition === 'approve') {
        const pending = business.documents.filter((d) => d.status === 'PENDING').length;
        if (!business.documents.some((d) => d.status === 'APPROVED')) {
          throw unprocessable('Approve at least one document before verifying the business');
        }
        if (pending > 0) throw unprocessable(`${pending} document(s) are still awaiting review`);
      }

      const data: Prisma.BusinessUpdateInput = { status: to };
      if (transition !== 'startReview') {
        data.reviewedAt = new Date();
        data.reviewedBy = { connect: { id: admin.id } };
      }
      data.rejectionReason = reason ?? null;
      await tx.business.update({ where: { id: businessId }, data });
      await this.audit.record(
        {
          actorId: admin.id,
          businessId,
          action,
          entityType: 'Business',
          entityId: businessId,
          metadata: { from: business.status, to, ...(reason && { reason }) },
          ipAddress: meta.ipAddress,
        },
        tx,
      );
    });
    return this.buildState(businessId);
  }

  private assertTransition(transition: keyof typeof TRANSITIONS, from: Business['status']): void {
    if (!TRANSITIONS[transition]?.includes(from)) {
      throw conflict(`This action is not allowed while the business is ${from}`);
    }
  }

  private async buildState(businessId: string): Promise<VerificationState> {
    const business = await this.prisma.business.findUniqueOrThrow({
      where: { id: businessId },
      include: { documents: { orderBy: { createdAt: 'desc' } } },
    });
    return {
      businessId,
      verificationStatus: business.status,
      rejectionReason: business.rejectionReason,
      submittedAt: business.submittedAt?.toISOString() ?? null,
      reviewedAt: business.reviewedAt?.toISOString() ?? null,
      documents: business.documents.map(toDocumentView),
    };
  }
}
